const pool = require('../config/db');
const { ACTIVE_EVENT_STATUSES } = require('../config/constants');

/**
 * Serializes slot checks for a single date across concurrent transactions.
 * Must be called inside a transaction (lock is released on COMMIT/ROLLBACK).
 */
async function lockDate(date, db) {
  await db.query(`SELECT pg_advisory_xact_lock(hashtext('portapic:slot:' || $1::text))`, [date]);
}

async function getUsedSlotsForDate(date, { excludeEventId = null } = {}, db = pool) {
  const { rows } = await db.query(
    `SELECT
       (SELECT COUNT(*)::int
          FROM events
         WHERE event_date = $1::date
           AND status = ANY($2::text[])
           AND ($3::int IS NULL OR id <> $3::int)) AS event_slots,
       COALESCE((SELECT blocked_slots FROM blocked_dates WHERE blocked_date = $1::date), 0)::int AS blocked_slots`,
    [date, ACTIVE_EVENT_STATUSES, excludeEventId]
  );
  const { event_slots: eventSlots, blocked_slots: blockedSlots } = rows[0];
  return { eventSlots, blockedSlots, usedSlots: eventSlots + blockedSlots };
}

async function getMonthOccupancy(startDate, endDate, db = pool) {
  const { rows } = await db.query(
    `WITH event_usage AS (
       SELECT event_date AS date, COUNT(*)::int AS event_slots
         FROM events
        WHERE event_date >= $1::date AND event_date < $2::date
          AND status = ANY($3::text[])
        GROUP BY event_date
     ),
     blocked AS (
       SELECT blocked_date AS date, blocked_slots
         FROM blocked_dates
        WHERE blocked_date >= $1::date AND blocked_date < $2::date
     )
     SELECT COALESCE(e.date, b.date) AS date,
            COALESCE(e.event_slots, 0)::int AS event_slots,
            COALESCE(b.blocked_slots, 0)::int AS blocked_slots
       FROM event_usage e
       FULL OUTER JOIN blocked b ON b.date = e.date
      ORDER BY 1`,
    [startDate, endDate, ACTIVE_EVENT_STATUSES]
  );
  return rows;
}

async function countNonCancelledEventsForDate(date, db = pool) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS count
       FROM events
      WHERE event_date = $1::date
        AND status <> 'cancelled'`,
    [date]
  );
  return rows[0].count;
}

module.exports = { lockDate, getUsedSlotsForDate, getMonthOccupancy, countNonCancelledEventsForDate };
