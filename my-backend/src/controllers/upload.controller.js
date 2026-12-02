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
  'image/svg+xml',
]);

const ALLOWED_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  'application/pdf',
]);

const EXT_BY_MIME = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
};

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
    if (kind === 'logo' && !IMAGE_MIME_TYPES.has(uploadedFile.mimetype)) {
      throw new HttpError(400, 'Logo hanya mendukung format PNG, JPG, WEBP, atau SVG.');
    }

    const ext =
      EXT_BY_MIME[uploadedFile.mimetype] ||
      path.extname(uploadedFile.originalname || '').toLowerCase() ||
      '';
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
      contentType: uploadedFile.mimetype,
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
