const crypto = require('crypto');
const { HttpError } = require('../utils/httpError');
const { withTransaction } = require('../utils/transaction');

const UNSAFE_HTML_RE = /<[^>]*>|javascript:|on\w+\s*=/i;
const UNSAFE_SQL_RE = /(\b(union\s+select|drop\s+table|delete\s+from|insert\s+into|update\s+\w+\s+set|alter\s+table)\b|--|\/\*|\*\/)/i;

function sanitizeText(raw, maxLen, fieldName, required = false) {
  if (raw === undefined || raw === null || raw === '') {
    if (required) throw new HttpError(400, `${fieldName} wajib diisi.`);
    return null;
  }
  const value = String(raw).replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!value) {
    if (required) throw new HttpError(400, `${fieldName} wajib diisi.`);
    return null;
  }
  if (value.length > maxLen) {
    throw new HttpError(400, `${fieldName} melebihi panjang maksimal (${maxLen} karakter).`);
  }
  if (UNSAFE_HTML_RE.test(value) || UNSAFE_SQL_RE.test(value)) {
    throw new HttpError(400, `${fieldName} mengandung karakter atau pola yang tidak diperbolehkan.`);
  }
  return value;
}

function sanitizeOptionalUrl(raw, fieldName) {
  if (raw === undefined || raw === null || raw === '') return null;
  const value = String(raw).trim();
  if (!value) return null;
  if (value.length > 2048 || /[\s<>"]/.test(value)) {
    throw new HttpError(400, `${fieldName} tidak valid.`);
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch (_) {
    throw new HttpError(400, `${fieldName} harus berupa URL yang valid.`);
  }

  const isLocalDev = !process.env.VERCEL && process.env.NODE_ENV !== 'production';
  const isVercelBlob =
    parsed.protocol === 'https:' && parsed.hostname.toLowerCase().endsWith('.public.blob.vercel-storage.com');
  const isLocalUpload =
    isLocalDev &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
    parsed.pathname.startsWith('/uploads/');

  if (!isVercelBlob && !isLocalUpload) {
    throw new HttpError(400, `${fieldName} harus berasal dari penyimpanan file Porta Pic yang sah.`);
  }
  return parsed.toString();
}

function normalizeIndonesianWhatsApp(raw) {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '').trim();
  if (!cleaned) {
    throw new HttpError(400, 'Nomor WhatsApp wajib diisi.');
  }

  let normalized = cleaned;
  if (normalized.startsWith('+62')) {
    normalized = `+62${normalized.slice(3)}`;
  } else if (normalized.startsWith('62')) {
    normalized = `+62${normalized.slice(2)}`;
  } else if (normalized.startsWith('08')) {
    normalized = `+62${normalized.slice(1)}`;
  } else {
    throw new HttpError(400, 'Nomor WhatsApp harus diawali 08 atau +628.');
  }

  if (!/^\+628[0-9]{7,12}$/.test(normalized)) {
    throw new HttpError(400, 'Format nomor WhatsApp Indonesia tidak valid (contoh: 081234567890).');
  }

  return normalized;
}

function generateBookingCode(eventDate) {
  const year = /^\d{4}/.test(String(eventDate || '')) ? String(eventDate).slice(0, 4) : String(new Date().getFullYear());
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  return `PP-${year}-${suffix}`;
}

function normalizeServiceType(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'partnership' || val === 'profit_sharing') return 'partnership';
  if (val === 'reguler' || val === 'rental') return 'reguler';
  return '';
}

function normalizePackageCategory(raw) {
  if (!raw) return null;
  const val = String(raw).trim().toLowerCase();
  if (val === 'unlimited' || val === 'quota') return val;
  return null;
}

async function createDirectBooking(body) {
  if (!body || typeof body !== 'object') {
    throw new HttpError(400, 'Payload booking tidak valid.');
  }

  if (body.privacy_consent === false) {
    throw new HttpError(400, 'Anda harus menyetujui persetujuan penggunaan data (UU PDP) sebelum mengirim booking.');
  }
  const privacyConsent = body.privacy_consent !== undefined ? Boolean(body.privacy_consent) : true;

  const customerName = sanitizeText(body.customer_name, 120, 'Nama lengkap', true);
  const whatsappNumber = normalizeIndonesianWhatsApp(body.whatsapp_number);
  const eventName = sanitizeText(body.event_name, 150, 'Nama acara', true);
  const eventType = sanitizeText(body.event_type, 80, 'Jenis acara', false);
  const eventDate = String(body.event_date || '').trim();
  const eventLocation = sanitizeText(body.event_location, 255, 'Lokasi acara', true);
  const startTime = String(body.start_time || '').trim();
  const endTime = String(body.end_time || '').trim();
  const estimatedGuests =
    body.estimated_guests !== undefined && body.estimated_guests !== null && body.estimated_guests !== ''
      ? Number(body.estimated_guests)
      : null;
  const picContact = sanitizeText(body.pic_contact, 120, 'Kontak PIC', false);
  const serviceType = normalizeServiceType(body.service_type);
  const packageCategory = normalizePackageCategory(body.package_category);
  const packageName = sanitizeText(body.package_name, 120, 'Nama paket', false);
  const estimatedPrice = Number.isFinite(Number(body.estimated_price))
    ? Math.max(0, Math.round(Number(body.estimated_price)))
    : 0;
  const selectedFrames = Array.isArray(body.selected_frames)
    ? body.selected_frames
        .slice(0, 20)
        .map((f) => sanitizeText(f, 40, 'Template frame', false))
        .filter(Boolean)
    : [];
  const customFrame = body.customFrame && typeof body.customFrame === 'object' ? body.customFrame : null;

  if (!eventDate || !startTime || !endTime || !serviceType) {
    throw new HttpError(400, 'Lengkapi semua field wajib (tanggal, jam acara, dan jenis layanan).');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    throw new HttpError(400, 'Format tanggal acara harus YYYY-MM-DD.');
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(startTime) || !/^\d{2}:\d{2}(:\d{2})?$/.test(endTime)) {
    throw new HttpError(400, 'Format jam mulai dan jam selesai harus HH:MM.');
  }
  if (endTime <= startTime) {
    throw new HttpError(400, 'Jam selesai harus lebih akhir daripada jam mulai.');
  }
  if (estimatedGuests !== null && (!Number.isInteger(estimatedGuests) || estimatedGuests < 0 || estimatedGuests > 100000)) {
    throw new HttpError(400, 'Perkiraan jumlah pengunjung harus berupa angka valid.');
  }

  let cfFields = null;
  if (customFrame) {
    const photoCountRaw =
      customFrame.photo_count !== undefined
        ? Number(customFrame.photo_count)
        : customFrame.photoCount !== undefined
          ? Number(customFrame.photoCount)
          : null;
    if (photoCountRaw !== null && (!Number.isInteger(photoCountRaw) || photoCountRaw < 1 || photoCountRaw > 8)) {
      throw new HttpError(400, 'Jumlah foto custom frame tidak valid.');
    }

    cfFields = {
      theme_name: sanitizeText(customFrame.theme_name || customFrame.theme || customFrame.textMain, 150, 'Tema frame', false),
      print_format: sanitizeText(customFrame.print_format || customFrame.format, 30, 'Format cetak', false),
      orientation: sanitizeText(customFrame.orientation, 20, 'Orientasi frame', false),
      photo_count: photoCountRaw,
      layout_arrangement: sanitizeText(customFrame.layout_arrangement || customFrame.layout, 40, 'Susunan foto', false),
      photo_ratio: sanitizeText(customFrame.photo_ratio || customFrame.ratio, 20, 'Rasio foto', false),
      photo_spacing: sanitizeText(customFrame.photo_spacing || customFrame.gap, 30, 'Jarak foto', false),
      corner_radius: sanitizeText(customFrame.corner_radius || customFrame.radius, 30, 'Kelengkungan sudut', false),
      photo_border_style: sanitizeText(customFrame.photo_border_style || customFrame.style, 30, 'Bentuk foto', false),
      background_color: sanitizeText(customFrame.background_color || customFrame.bgColor, 30, 'Warna latar', false),
      font_style: sanitizeText(customFrame.font_style || customFrame.font, 40, 'Gaya huruf', false),
      logo_position: sanitizeText(customFrame.logo_position || customFrame.logoPos, 30, 'Posisi logo', false),
      primary_text: sanitizeText(customFrame.primary_text || customFrame.textMain, 120, 'Teks utama frame', false),
      secondary_text: sanitizeText(customFrame.secondary_text || customFrame.textSub, 160, 'Teks sekunder frame', false),
      frame_event_date: sanitizeText(customFrame.frame_event_date || customFrame.textDate, 60, 'Tanggal frame', false),
      design_notes: sanitizeText(customFrame.design_notes || customFrame.notes, 600, 'Catatan desain', false),
      desired_elements: sanitizeText(customFrame.desired_elements || customFrame.elements, 200, 'Elemen desain', false),
      ornaments: sanitizeText(customFrame.ornaments, 200, 'Ornamen desain', false),
      logo_url: sanitizeOptionalUrl(customFrame.logo_url || customFrame.logoUrl, 'URL logo'),
      reference_file_url: sanitizeOptionalUrl(customFrame.reference_file_url || customFrame.referenceFileUrl, 'URL referensi desain'),
    };
  }

  const MAX_BOOKINGS_PER_DAY = 2;

  return withTransaction(async (client) => {
    // Advisory lock per event_date prevents race conditions on concurrent bookings
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [eventDate]);

    // Check manual admin block first (if blocked_dates table exists)
    try {
      const blocked = await client.query(
        'SELECT 1 FROM blocked_dates WHERE blocked_date = $1::date LIMIT 1',
        [eventDate]
      );
      if (blocked.rows.length > 0) {
        throw new HttpError(409, 'Tanggal acara tersebut sedang diblokir. Silakan pilih tanggal lain.');
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // Ignore if blocked_dates table is not created yet
    }

    const confirmedCountRes = await client.query(
      `SELECT COUNT(*)::int AS cnt
       FROM bookings
       WHERE event_date = $1::date
         AND status = 'confirmed'`,
      [eventDate]
    );

    const confirmedCount = confirmedCountRes.rows[0] ? confirmedCountRes.rows[0].cnt : 0;
    if (confirmedCount >= MAX_BOOKINGS_PER_DAY) {
      throw new HttpError(
        409,
        `Kuota tanggal acara tersebut sudah penuh (maksimal ${MAX_BOOKINGS_PER_DAY} booking per hari). Silakan pilih tanggal lain.`
      );
    }

    let bookingCode = generateBookingCode(eventDate);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const exists = await client.query('SELECT 1 FROM bookings WHERE booking_code = $1', [bookingCode]);
      if (exists.rows.length === 0) break;
      bookingCode = generateBookingCode(eventDate);
    }

    const insertBooking = await client.query(
      `INSERT INTO bookings (
        booking_code, customer_name, whatsapp_number, event_name, event_type,
        event_date, event_location, start_time, end_time, estimated_guests,
        pic_contact, service_type, package_category, package_name,
        estimated_price, selected_frames, privacy_consent, status
      )
      VALUES (
        $1, $2, $3, $4, $5,
        $6::date, $7, $8::time, $9::time, $10,
        $11, $12, $13, $14,
        $15, $16::text[], $17, 'pending'
      )
      RETURNING
        id, booking_code, customer_name, whatsapp_number, event_name, event_type,
        TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date, event_location,
        TO_CHAR(start_time, 'HH24:MI') AS start_time, TO_CHAR(end_time, 'HH24:MI') AS end_time,
        estimated_guests, pic_contact, service_type, package_category, package_name,
        estimated_price, selected_frames, privacy_consent, status, created_at`,
      [
        bookingCode,
        customerName,
        whatsappNumber,
        eventName,
        eventType,
        eventDate,
        eventLocation,
        startTime,
        endTime,
        estimatedGuests,
        picContact,
        serviceType,
        packageCategory,
        packageName,
        estimatedPrice,
        selectedFrames,
        privacyConsent,
      ]
    );

    const booking = insertBooking.rows[0];
    let savedCustomFrame = null;

    if (cfFields) {
      const cfResult = await client.query(
        `INSERT INTO custom_frames (
          booking_id, theme_name, print_format, orientation, photo_count,
          layout_arrangement, photo_ratio, photo_spacing, corner_radius,
          photo_border_style, background_color, font_style, logo_position,
          primary_text, secondary_text, frame_event_date, design_notes,
          desired_elements, ornaments, logo_url, reference_file_url
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13,
          $14, $15, $16, $17,
          $18, $19, $20, $21
        )
        RETURNING *`,
        [
          booking.id,
          cfFields.theme_name,
          cfFields.print_format,
          cfFields.orientation,
          cfFields.photo_count,
          cfFields.layout_arrangement,
          cfFields.photo_ratio,
          cfFields.photo_spacing,
          cfFields.corner_radius,
          cfFields.photo_border_style,
          cfFields.background_color,
          cfFields.font_style,
          cfFields.logo_position,
          cfFields.primary_text,
          cfFields.secondary_text,
          cfFields.frame_event_date,
          cfFields.design_notes,
          cfFields.desired_elements,
          cfFields.ornaments,
          cfFields.logo_url,
          cfFields.reference_file_url,
        ]
      );
      savedCustomFrame = cfResult.rows[0];
    }

    return {
      ...booking,
      custom_frame: savedCustomFrame,
    };
  });
}

module.exports = { createDirectBooking };
