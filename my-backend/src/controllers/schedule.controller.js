const pool = require('../config/db');
const { HttpError } = require('../utils/httpError');

function resolveMonthRange(monthParam) {
  let year;
  let month;
  if (monthParam) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(monthParam).trim());
    if (!match) {
      throw new HttpError(400, 'Format parameter month harus YYYY-MM.');
    }
    year = Number(match[1]);
    month = Number(match[2]);
    if (month < 1 || month > 12) {
      throw new HttpError(400, 'Bulan harus antara 01 sampai 12.');
    }
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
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

const MAX_BOOKINGS_PER_DAY = 2;

async function getSchedule(req, res) {
  const { monthKey, startStr, endStr } = resolveMonthRange(req.query.month);

  const [fullRowsRes, countRowsRes] = await Promise.all([
    pool.query(
      `SELECT DISTINCT booked_date FROM (
         SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS booked_date
         FROM bookings
         WHERE event_date >= $1::date
           AND event_date < $2::date
           AND status = 'confirmed'
         GROUP BY event_date
         HAVING COUNT(*) >= $3
         UNION
         SELECT TO_CHAR(blocked_date, 'YYYY-MM-DD') AS booked_date
         FROM blocked_dates
         WHERE blocked_date >= $1::date
           AND blocked_date < $2::date
       ) combined
       ORDER BY booked_date ASC`,
      [startStr, endStr, MAX_BOOKINGS_PER_DAY]
    ).catch(async () =>
      pool.query(
        `SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS booked_date
         FROM bookings
         WHERE event_date >= $1::date
           AND event_date < $2::date
           AND status = 'confirmed'
         GROUP BY event_date
         HAVING COUNT(*) >= $3
         ORDER BY booked_date ASC`,
        [startStr, endStr, MAX_BOOKINGS_PER_DAY]
      )
    ),
    pool.query(
      `SELECT TO_CHAR(event_date, 'YYYY-MM-DD') AS event_date, COUNT(*)::int AS cnt
       FROM bookings
       WHERE event_date >= $1::date
         AND event_date < $2::date
         AND status = 'confirmed'
       GROUP BY event_date`,
      [startStr, endStr]
    ),
  ]);

  const bookingCounts = {};
  countRowsRes.rows.forEach((r) => {
    bookingCounts[r.event_date] = r.cnt;
  });

  res.json({
    month: monthKey,
    maxBookingsPerDay: MAX_BOOKINGS_PER_DAY,
    bookedDates: fullRowsRes.rows.map((r) => r.booked_date),
    bookingCounts,
  });
}

module.exports = { getSchedule };
