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

async function getSchedule(req, res) {
  const { monthKey, startStr, endStr } = resolveMonthRange(req.query.month);

  const { rows } = await pool.query(
    `SELECT DISTINCT TO_CHAR(event_date, 'YYYY-MM-DD') AS booked_date
     FROM bookings
     WHERE event_date >= $1::date
       AND event_date < $2::date
       AND status IN ('pending', 'confirmed')
     ORDER BY booked_date ASC`,
    [startStr, endStr]
  );

  res.json({
    month: monthKey,
    bookedDates: rows.map((r) => r.booked_date),
  });
}

module.exports = { getSchedule };
