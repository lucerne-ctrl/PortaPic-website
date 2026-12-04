const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { HttpError } = require('../utils/httpError');

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (safe under Vercel 4.5 MB serverless body cap)

const IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  'application/pdf',
]);

const EXT_BY_MIME = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

// Magic-byte signature verification (prevents spoofed Content-Type / renamed executables or HTML/SVG)
function detectMagicMime(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return 'image/webp';
  }
  // PDF: %PDF
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return 'application/pdf';
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter(req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new HttpError(
          400,
          'Format file tidak didukung. Gunakan PNG, JPG, WEBP, SVG, atau PDF (untuk referensi).'
        )
      );
    }
    return cb(null, true);
  },
});

function uploadMiddleware(req, res, next) {
  upload.any()(req, res, (err) => {
    if (!err) return next();
    console.error('Upload error (multer):', err);
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          status: 'error',
          error: 'Ukuran file melebihi batas maksimal 4 MB.',
          message: 'Ukuran file melebihi batas maksimal 4 MB.',
        });
      }
      return res.status(400).json({
        status: 'error',
        error: `Upload gagal: ${err.message}`,
        message: `Upload gagal: ${err.message}`,
      });
    }
    const status = err.statusCode || err.status || 400;
    const msg = err.message || 'Upload failed';
    return res.status(status).json({ status: 'error', error: msg, message: msg });
  });
}

async function handleUpload(req, res) {
  try {
    const uploadedFile = req.file || (Array.isArray(req.files) && req.files[0]);
    if (!uploadedFile) {
      throw new HttpError(400, 'File tidak ditemukan. Sertakan file dalam multipart form-data.');
    }

    const kind = String((req.body && req.body.kind) || req.query.kind || 'reference').toLowerCase();
    const detectedMime = detectMagicMime(uploadedFile.buffer);
    if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
      throw new HttpError(400, 'Isi file tidak valid. Hanya file PNG, JPG, WEBP, atau PDF asli yang diizinkan.');
    }
    if (kind === 'logo' && !IMAGE_MIME_TYPES.has(detectedMime)) {
      throw new HttpError(400, 'Logo hanya mendukung format PNG, JPG, atau WEBP.');
    }

    const ext = EXT_BY_MIME[detectedMime] || '';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const token = process.env.BLOB_READ_WRITE_TOKEN;

    // Local dev fallback when BLOB_READ_WRITE_TOKEN is not configured and not running on Vercel
    if (!token && !process.env.VERCEL) {
      const uploadsDir = path.resolve(__dirname, '../../uploads');
      fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, safeName), uploadedFile.buffer);
      const localUrl = `${req.protocol}://${req.get('host')}/uploads/${safeName}`;
      return res.status(201).json({ url: localUrl });
    }

    if (!token) {
      throw new HttpError(
        503,
        'Penyimpanan cloud belum dikonfigurasi (BLOB_READ_WRITE_TOKEN belum diatur di Vercel).'
      );
    }

    const { put } = await import('@vercel/blob');
    const folder = kind === 'logo' ? 'custom-frames/logos' : 'custom-frames/references';
    const pathname = `${folder}/${safeName}`;

    const blob = await put(pathname, uploadedFile.buffer, {
      access: 'public',
      contentType: detectedMime,
      token,
    });

    return res.status(201).json({ url: blob.url });
  } catch (err) {
    console.error('Upload error:', err);
    const status = err.statusCode || err.status || 500;
    const msg = err.message || 'Upload failed';
    return res.status(status).json({ status: 'error', error: msg, message: msg });
  }
}

module.exports = {
  uploadMiddleware,
  handleUpload,
};
