const pool = require('../config/db');

async function listBetween(startDate, endDate, db = pool) {
  const { rows } = await db.query(
    `SELECT id, blocked_date, reason, blocked_slots, created_at
       FROM blocked_dates
      WHERE blocked_date >= $1::date AND blocked_date < $2::date
      ORDER BY blocked_date`,
    [startDate, endDate]
  );
  return rows;
}

async function listFrom(fromDate, db = pool) {
  const { rows } = await db.query(
    `SELECT id, blocked_date, reason, blocked_slots, created_at
       FROM blocked_dates
      WHERE blocked_date >= $1::date
      ORDER BY blocked_date`,
    [fromDate]
  );
  return rows;
}

async function upsert({ blocked_date, reason, blocked_slots }, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO blocked_dates (blocked_date, reason, blocked_slots)
     VALUES ($1::date, $2, $3)
     ON CONFLICT (blocked_date)
     DO UPDATE SET reason = EXCLUDED.reason, blocked_slots = EXCLUDED.blocked_slots
     RETURNING id, blocked_date, reason, blocked_slots, created_at, (xmax = 0) AS inserted`,
    [blocked_date, reason, blocked_slots]
  );
  return rows[0];
}

async function deleteById(id, db = pool) {
  const { rows } = await db.query(
    `DELETE FROM blocked_dates WHERE id = $1
     RETURNING id, blocked_date, reason, blocked_slots`,
    [id]
  );
  return rows[0] || null;
}

async function deleteByDate(date, db = pool) {
  const { rows } = await db.query(
    `DELETE FROM blocked_dates WHERE blocked_date = $1::date
     RETURNING id, blocked_date, reason, blocked_slots`,
    [date]
  );
  return rows[0] || null;
}

module.exports = { listBetween, listFrom, upsert, deleteById, deleteByDate };
