const pool = require('../config/db');
const { HttpError } = require('../utils/httpError');

const MAX_BOOKINGS_PER_DAY = 2;

function resolveMonthRange(monthParam) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthParam).trim());
  if (!match) {
    throw new HttpError(400, 'Format parameter month harus YYYY-MM.');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new HttpError(400, 'Bulan harus antara 01 sampai 12.');
  }

  const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const endStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;

  return {
    monthKey: `${year}-${String(month).padStart(2, '0')}`,
    startStr,
    endStr,
  };
}

async function getSchedule(req, res) {
  const monthParam = req.query.month ? String(req.query.month).trim() : '';
  const fetchAll = req.query.all === 'true' || !monthParam;

  let monthKey = 'all';
  let rows;

  if (fetchAll) {
    // Single fast SQL query using idx_bookings_event_date_status + blocked_dates
    const sqlAll = `
      SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS cnt, FALSE AS is_blocked
      FROM bookings
      WHERE status = 'confirmed'
        AND event_date >= CURRENT_DATE - INTERVAL '1 day'
      GROUP BY event_date
      UNION ALL
      SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, 0 AS cnt, TRUE AS is_blocked
      FROM blocked_dates
      WHERE blocked_date >= CURRENT_DATE - INTERVAL '1 day'
    `;
    const fallbackAll = `
      SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS cnt, FALSE AS is_blocked
      FROM bookings
      WHERE status = 'confirmed'
        AND event_date >= CURRENT_DATE - INTERVAL '1 day'
      GROUP BY event_date
    `;
    ({ rows } = await pool.query(sqlAll).catch(() => pool.query(fallbackAll)));
  } else {
    const range = resolveMonthRange(monthParam);
    monthKey = range.monthKey;
    const sqlMonth = `
      SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS cnt, FALSE AS is_blocked
      FROM bookings
      WHERE event_date >= $1::date
        AND event_date < $2::date
        AND status = 'confirmed'
      GROUP BY event_date
      UNION ALL
      SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS date, 0 AS cnt, TRUE AS is_blocked
      FROM blocked_dates
      WHERE blocked_date >= $1::date
        AND blocked_date < $2::date
    `;
    const fallbackMonth = `
      SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS cnt, FALSE AS is_blocked
      FROM bookings
      WHERE event_date >= $1::date
        AND event_date < $2::date
        AND status = 'confirmed'
      GROUP BY event_date
    `;
    ({ rows } = await pool
      .query(sqlMonth, [range.startStr, range.endStr])
      .catch(() => pool.query(fallbackMonth, [range.startStr, range.endStr])));
  }

  const bookingCounts = {};
  const fullSet = new Set();

  rows.forEach((r) => {
    if (r.is_blocked) {
      fullSet.add(r.date);
    } else {
      const cnt = Number(r.cnt || 0);
      bookingCounts[r.date] = cnt;
      if (cnt >= MAX_BOOKINGS_PER_DAY) {
        fullSet.add(r.date);
      }
    }
  });

  res.set('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
  res.json({
    month: monthKey,
    maxBookingsPerDay: MAX_BOOKINGS_PER_DAY,
    bookedDates: Array.from(fullSet).sort(),
    bookingCounts,
  });
}

module.exports = { getSchedule };
