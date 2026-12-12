const pool = require('../config/db');
const { HttpError } = require('../utils/httpError');

const ALLOWED_STATUSES = new Set(['pending', 'confirmed', 'completed', 'rejected']);
const ALLOWED_PACKAGES = new Set(['reguler', 'partnership']);
const MAX_BOOKINGS_PER_DAY = 2;

let blockedTableEnsured = false;
async function ensureBlockedDatesTable() {
  if (blockedTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS blocked_dates (
      id SERIAL PRIMARY KEY,
      blocked_date DATE UNIQUE NOT NULL,
      reason VARCHAR(255) NOT NULL DEFAULT 'Acara internal / offline',
      blocked_slots INTEGER NOT NULL DEFAULT 2,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // Ensure compatibility if blocked_dates existed earlier with/without blocked_slots or unique index
  await pool
    .query(`ALTER TABLE blocked_dates ADD COLUMN IF NOT EXISTS blocked_slots INTEGER NOT NULL DEFAULT 2`)
    .catch(() => {});
  await pool
    .query(`ALTER TABLE blocked_dates ALTER COLUMN blocked_slots SET DEFAULT 2`)
    .catch(() => {});
  await pool
    .query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_blocked_dates_unique_date ON blocked_dates (blocked_date)`)
    .catch(() => {});
  blockedTableEnsured = true;
}

function formatBookingRow(r) {
  return {
    id: r.id,
    booking_code: r.booking_code,
    customer_name: r.customer_name,
    whatsapp_number: r.whatsapp_number,
    event_name: r.event_name,
    event_type: r.event_type,
    event_date: r.event_date_str,
    event_location: r.event_location,
    start_time: r.start_time_str,
    end_time: r.end_time_str,
    estimated_guests: r.estimated_guests,
    pic_contact: r.pic_contact,
    service_type: r.service_type,
    package_category: r.package_category,
    package_name: r.package_name,
    estimated_price: Number(r.estimated_price || 0),
    selected_frames: Array.isArray(r.selected_frames) ? r.selected_frames : [],
    status: r.status,
    created_at: r.created_at,
    has_custom_frame: Boolean(r.cf_id),
    custom_frame: r.cf_id
      ? {
          id: r.cf_id,
          theme_name: r.cf_theme_name,
          print_format: r.cf_print_format,
          orientation: r.cf_orientation,
          photo_count: r.cf_photo_count,
          layout_arrangement: r.cf_layout_arrangement,
          photo_ratio: r.cf_photo_ratio,
          photo_spacing: r.cf_photo_spacing,
          corner_radius: r.cf_corner_radius,
          photo_border_style: r.cf_photo_border_style,
          background_color: r.cf_background_color,
          font_style: r.cf_font_style,
          logo_position: r.cf_logo_position,
          primary_text: r.cf_primary_text,
          secondary_text: r.cf_secondary_text,
          frame_event_date: r.cf_frame_event_date,
          design_notes: r.cf_design_notes,
          desired_elements: r.cf_desired_elements,
          ornaments: r.cf_ornaments,
          logo_url: r.cf_logo_url,
          reference_file_url: r.cf_reference_file_url,
        }
      : null,
  };
}

async function listBookings(req, res) {
  const statusParam = String(req.query.status || 'all').toLowerCase().trim();
  const packageParam = String(req.query.package || 'all').toLowerCase().trim();
  const searchParam = String(req.query.search || '').trim().slice(0, 120);
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(1000, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
  const offset = (page - 1) * limit;

  const where = [];
  const params = [];

  if (statusParam !== 'all' && ALLOWED_STATUSES.has(statusParam)) {
    params.push(statusParam);
    where.push(`b.status = $${params.length}`);
  }
  if (packageParam !== 'all' && ALLOWED_PACKAGES.has(packageParam)) {
    params.push(packageParam);
    where.push(`b.service_type = $${params.length}`);
  }
  if (searchParam) {
    params.push(`%${searchParam}%`);
    const idx = params.length;
    where.push(
      `(b.booking_code ILIKE $${idx} OR b.customer_name ILIKE $${idx} OR b.whatsapp_number ILIKE $${idx} OR b.event_location ILIKE $${idx} OR b.event_name ILIKE $${idx})`
    );
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRes, rowsRes, kpiRes] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM bookings b ${whereSql}`, params),
    pool.query(
      `SELECT
         b.id, b.booking_code, b.customer_name, b.whatsapp_number,
         b.event_name, b.event_type,
         TO_CHAR(b.event_date, 'YYYY-MM-DD') AS event_date_str,
         b.event_location,
         TO_CHAR(b.start_time, 'HH24:MI') AS start_time_str,
         TO_CHAR(b.end_time, 'HH24:MI') AS end_time_str,
         b.estimated_guests, b.pic_contact,
         b.service_type, b.package_category, b.package_name,
         b.estimated_price, b.selected_frames, b.status, b.created_at,
         cf.id AS cf_id, cf.theme_name AS cf_theme_name, cf.print_format AS cf_print_format,
         cf.orientation AS cf_orientation, cf.photo_count AS cf_photo_count,
         cf.layout_arrangement AS cf_layout_arrangement, cf.photo_ratio AS cf_photo_ratio,
         cf.photo_spacing AS cf_photo_spacing, cf.corner_radius AS cf_corner_radius,
         cf.photo_border_style AS cf_photo_border_style, cf.background_color AS cf_background_color,
         cf.font_style AS cf_font_style, cf.logo_position AS cf_logo_position,
         cf.primary_text AS cf_primary_text, cf.secondary_text AS cf_secondary_text,
         cf.frame_event_date AS cf_frame_event_date, cf.design_notes AS cf_design_notes,
         cf.desired_elements AS cf_desired_elements, cf.ornaments AS cf_ornaments,
         cf.logo_url AS cf_logo_url, cf.reference_file_url AS cf_reference_file_url
       FROM bookings b
       LEFT JOIN custom_frames cf ON cf.booking_id = b.id
       ${whereSql}
       ORDER BY b.created_at DESC, b.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE b.status = 'pending')::int AS pending_count,
        COUNT(*) FILTER (WHERE b.status = 'confirmed')::int AS confirmed_count,
        COUNT(*) FILTER (WHERE cf.id IS NOT NULL)::int AS custom_frame_count,
        COUNT(*) FILTER (
          WHERE date_trunc('month', b.event_date) = date_trunc('month', CURRENT_DATE)
        )::int AS this_month_count,
        TO_CHAR(
          MIN(b.event_date) FILTER (WHERE b.status = 'confirmed' AND b.event_date >= CURRENT_DATE),
          'YYYY-MM-DD'
        ) AS next_confirmed_date
      FROM bookings b
      LEFT JOIN custom_frames cf ON cf.booking_id = b.id
    `),
  ]);

  const total = countRes.rows[0] ? countRes.rows[0].total : 0;
  const kpiRow = kpiRes.rows[0] || {};

  return res.json({
    data: rowsRes.rows.map(formatBookingRow),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    kpi: {
      pending: kpiRow.pending_count || 0,
      confirmed: kpiRow.confirmed_count || 0,
      customFrame: kpiRow.custom_frame_count || 0,
      thisMonth: kpiRow.this_month_count || 0,
      nextConfirmedDate: kpiRow.next_confirmed_date || null,
    },
  });
}

async function getBookingDetail(req, res) {
  await ensureBlockedDatesTable();
  const idOrCode = String(req.params.id || '').trim();
  const isNumeric = /^\d{1,9}$/.test(idOrCode) && Number(idOrCode) <= 2147483647;

  const { rows } = await pool.query(
    `SELECT
       b.id, b.booking_code, b.customer_name, b.whatsapp_number,
       b.event_name, b.event_type,
       TO_CHAR(b.event_date, 'YYYY-MM-DD') AS event_date_str,
       b.event_location,
       TO_CHAR(b.start_time, 'HH24:MI') AS start_time_str,
       TO_CHAR(b.end_time, 'HH24:MI') AS end_time_str,
       b.estimated_guests, b.pic_contact,
       b.service_type, b.package_category, b.package_name,
       b.estimated_price, b.selected_frames, b.status, b.created_at,
       cf.id AS cf_id, cf.theme_name AS cf_theme_name, cf.print_format AS cf_print_format,
       cf.orientation AS cf_orientation, cf.photo_count AS cf_photo_count,
       cf.layout_arrangement AS cf_layout_arrangement, cf.photo_ratio AS cf_photo_ratio,
       cf.photo_spacing AS cf_photo_spacing, cf.corner_radius AS cf_corner_radius,
       cf.photo_border_style AS cf_photo_border_style, cf.background_color AS cf_background_color,
       cf.font_style AS cf_font_style, cf.logo_position AS cf_logo_position,
       cf.primary_text AS cf_primary_text, cf.secondary_text AS cf_secondary_text,
       cf.frame_event_date AS cf_frame_event_date, cf.design_notes AS cf_design_notes,
       cf.desired_elements AS cf_desired_elements, cf.ornaments AS cf_ornaments,
       cf.logo_url AS cf_logo_url, cf.reference_file_url AS cf_reference_file_url
     FROM bookings b
     LEFT JOIN custom_frames cf ON cf.booking_id = b.id
     WHERE ${isNumeric ? 'b.id = $1::int' : 'b.booking_code = $1'}
     LIMIT 1`,
    [idOrCode]
  );

  if (!rows.length) {
    throw new HttpError(404, 'Booking tidak ditemukan.');
  }

  const booking = formatBookingRow(rows[0]);

  const [conflictRes, blockedRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS cnt
       FROM bookings
       WHERE event_date = $1::date
         AND id <> $2::int
         AND status = 'confirmed'`,
      [booking.event_date, booking.id]
    ),
    pool.query(
      `SELECT reason FROM blocked_dates WHERE blocked_date = $1::date LIMIT 1`,
      [booking.event_date]
    ),
  ]);

  const otherConfirmedCount = conflictRes.rows[0] ? conflictRes.rows[0].cnt : 0;
  const blockedReason = blockedRes.rows[0] ? blockedRes.rows[0].reason : null;
  const totalConfirmedOnDate = booking.status === 'confirmed' ? otherConfirmedCount + 1 : otherConfirmedCount;
  const isFull = otherConfirmedCount >= MAX_BOOKINGS_PER_DAY;

  return res.json({
    data: {
      ...booking,
      schedule_check: {
        available: !isFull && !blockedReason,
        confirmedCount: totalConfirmedOnDate,
        otherConfirmedCount,
        maxBookingsPerDay: MAX_BOOKINGS_PER_DAY,
        conflictCount: isFull ? otherConfirmedCount : 0,
        blockedReason,
      },
    },
  });
}

async function updateBookingStatus(req, res) {
  await ensureBlockedDatesTable();
  const idOrCode = String(req.params.id || '').trim();
  const isNumeric = /^\d{1,9}$/.test(idOrCode) && Number(idOrCode) <= 2147483647;
  const nextStatus = req.body && typeof req.body.status === 'string' ? req.body.status.toLowerCase().trim() : '';

  if (!['pending', 'confirmed', 'rejected', 'completed'].includes(nextStatus)) {
    throw new HttpError(400, 'Status harus salah satu dari: pending, confirmed, rejected, completed.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: existing } = await client.query(
      `SELECT id, booking_code, status, TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date_str
       FROM bookings
       WHERE ${isNumeric ? 'id = $1::int' : 'booking_code = $1'}
       FOR UPDATE`,
      [idOrCode]
    );

    if (!existing.length) {
      throw new HttpError(404, 'Booking tidak ditemukan.');
    }

    const booking = existing[0];

    if (nextStatus === 'pending' && booking.status !== 'rejected') {
      throw new HttpError(400, 'Hanya booking berstatus rejected yang dapat dikembalikan ke pending.');
    }

    if (nextStatus === 'confirmed' && booking.status !== 'confirmed') {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [booking.event_date_str]);

      const blockedRes = await client.query(
        'SELECT reason FROM blocked_dates WHERE blocked_date = $1::date LIMIT 1',
        [booking.event_date_str]
      );
      if (blockedRes.rows.length > 0) {
        throw new HttpError(
          409,
          `Tanggal ini sedang diblokir (${blockedRes.rows[0].reason}). Buka blokir terlebih dahulu.`
        );
      }

      const confirmedCountRes = await client.query(
        `SELECT COUNT(*)::int AS cnt
         FROM bookings
         WHERE event_date = $1::date
           AND status = 'confirmed'
           AND id <> $2::int`,
        [booking.event_date_str, booking.id]
      );
      const confirmedCount = confirmedCountRes.rows[0] ? confirmedCountRes.rows[0].cnt : 0;
      if (confirmedCount >= MAX_BOOKINGS_PER_DAY) {
        throw new HttpError(
          409,
          `Kuota tanggal ini sudah penuh (maksimal ${MAX_BOOKINGS_PER_DAY} booking terkonfirmasi per hari).`
        );
      }
    }

    const { rows: updated } = await client.query(
      `UPDATE bookings
       SET status = $1
       WHERE id = $2
       RETURNING id, booking_code, status, TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date_str`,
      [nextStatus, booking.id]
    );

    await client.query('COMMIT');
    return res.json({
      status: 'ok',
      data: updated[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getAdminSchedule(req, res) {
  const monthParam = String(req.query.month || '').trim();
  const fetchAll = req.query.all === 'true' || !monthParam;

  if (fetchAll) {
    const runAllQueries = () =>
      Promise.all([
        pool.query(
          `SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS booked_date, COUNT(*)::int AS cnt
           FROM bookings
           WHERE status = 'confirmed'
           GROUP BY event_date
           ORDER BY booked_date ASC`
        ),
        pool.query(
          `SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, reason
           FROM blocked_dates
           ORDER BY blocked_date ASC`
        ),
      ]);

    let bookedRes;
    let allBlockedRes;
    try {
      [bookedRes, allBlockedRes] = await runAllQueries();
    } catch (err) {
      if (err && err.code === '42P01') {
        blockedTableEnsured = false;
        await ensureBlockedDatesTable();
        [bookedRes, allBlockedRes] = await runAllQueries();
      } else {
        throw err;
      }
    }

    const bookingCounts = {};
    const fullBookedDates = [];
    bookedRes.rows.forEach((r) => {
      bookingCounts[r.booked_date] = r.cnt;
      if (r.cnt >= MAX_BOOKINGS_PER_DAY) {
        fullBookedDates.push(r.booked_date);
      }
    });

    return res.json({
      month: 'all',
      maxBookingsPerDay: MAX_BOOKINGS_PER_DAY,
      bookedDates: fullBookedDates,
      bookingCounts,
      blockedDates: allBlockedRes.rows,
      allBlockedDates: allBlockedRes.rows,
    });
  }

  await ensureBlockedDatesTable();

  let year;
  let month;

  if (/^\d{4}-\d{2}$/.test(monthParam)) {
    [year, month] = monthParam.split('-').map(Number);
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }

  const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const endStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;

  const [bookedRes, blockedMonthRes, allBlockedRes] = await Promise.all([
    pool.query(
      `SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS booked_date, COUNT(*)::int AS cnt
       FROM bookings
       WHERE event_date >= $1::date
         AND event_date < $2::date
         AND status = 'confirmed'
       GROUP BY event_date
       ORDER BY booked_date ASC`,
      [startStr, endStr]
    ),
    pool.query(
      `SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, reason
       FROM blocked_dates
       WHERE blocked_date >= $1::date
         AND blocked_date < $2::date
       ORDER BY blocked_date ASC`,
      [startStr, endStr]
    ),
    pool.query(
      `SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, reason
       FROM blocked_dates
       ORDER BY blocked_date ASC`
    ),
  ]);

  const bookingCounts = {};
  const fullBookedDates = [];
  bookedRes.rows.forEach((r) => {
    bookingCounts[r.booked_date] = r.cnt;
    if (r.cnt >= MAX_BOOKINGS_PER_DAY) {
      fullBookedDates.push(r.booked_date);
    }
  });

  return res.json({
    month: `${year}-${String(month).padStart(2, '0')}`,
    maxBookingsPerDay: MAX_BOOKINGS_PER_DAY,
    bookedDates: fullBookedDates,
    bookingCounts,
    blockedDates: blockedMonthRes.rows,
    allBlockedDates: allBlockedRes.rows,
  });
}

async function blockDate(req, res) {
  const dateStr = req.body && typeof req.body.date === 'string' ? req.body.date.trim() : '';
  const reason =
    req.body && typeof req.body.reason === 'string'
      ? req.body.reason.trim().slice(0, 255)
      : 'Acara internal / offline';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD.');
  }

  const finalReason = reason || 'Acara internal / offline';
  const upsertSql = `
    INSERT INTO blocked_dates (blocked_date, reason, blocked_slots)
    VALUES ($1::date, $2, $3)
    ON CONFLICT (blocked_date)
    DO UPDATE SET reason = EXCLUDED.reason, blocked_slots = EXCLUDED.blocked_slots
    RETURNING TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, reason
  `;

  let result;
  try {
    result = await pool.query(upsertSql, [dateStr, finalReason, MAX_BOOKINGS_PER_DAY]);
  } catch (err) {
    if (err && (err.code === '42P01' || err.code === '42703' || err.code === '42P10')) {
      blockedTableEnsured = false;
      await ensureBlockedDatesTable();
      result = await pool.query(upsertSql, [dateStr, finalReason, MAX_BOOKINGS_PER_DAY]);
    } else {
      throw err;
    }
  }

  return res.status(201).json({
    status: 'ok',
    data: result.rows[0],
  });
}

async function unblockDate(req, res) {
  const dateStr = String(req.params.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new HttpError(400, 'Format tanggal harus YYYY-MM-DD.');
  }

  try {
    await pool.query(`DELETE FROM blocked_dates WHERE blocked_date = $1::date`, [dateStr]);
  } catch (err) {
    if (err && err.code === '42P01') {
      blockedTableEnsured = false;
      await ensureBlockedDatesTable();
    } else {
      throw err;
    }
  }
  return res.json({
    status: 'ok',
    deleted: true,
    date: dateStr,
  });
}

module.exports = {
  listBookings,
  getBookingDetail,
  updateBookingStatus,
  getAdminSchedule,
  blockDate,
  unblockDate,
};
