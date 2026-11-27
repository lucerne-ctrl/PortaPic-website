const pool = require('../config/db');
const { ACTIVE_EVENT_STATUSES } = require('../config/constants');

async function create(rental, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO rental_bookings (
       event_id, package_id, package_price_snapshot, extra_hours, extra_hours_fee,
       transport_fee, discount_amount, total_amount, deposit_required, balance_due_date
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::date)
     RETURNING id, payment_status`,
    [
      rental.event_id,
      rental.package_id,
      rental.package_price_snapshot,
      rental.extra_hours,
      rental.extra_hours_fee,
      rental.transport_fee,
      rental.discount_amount,
      rental.total_amount,
      rental.deposit_required,
      rental.balance_due_date,
    ]
  );
  return rows[0];
}

async function findByEventIdForUpdate(eventId, db) {
  const { rows } = await db.query(
    `SELECT id, event_id, total_amount, deposit_required, payment_status
       FROM rental_bookings
      WHERE event_id = $1
      FOR UPDATE`,
    [eventId]
  );
  return rows[0] || null;
}

async function updatePaymentStatus(id, paymentStatus, db = pool) {
  await db.query(`UPDATE rental_bookings SET payment_status = $2 WHERE id = $1`, [id, paymentStatus]);
}

async function updateBalanceDueDateByEventId(eventId, balanceDueDate, db = pool) {
  const { rows } = await db.query(
    `UPDATE rental_bookings SET balance_due_date = $2::date
      WHERE event_id = $1
      RETURNING balance_due_date`,
    [eventId, balanceDueDate]
  );
  return rows[0] || null;
}

async function findUnpaid(db = pool) {
  const { rows } = await db.query(
    `SELECT e.id AS event_id, e.booking_code, e.event_name, e.event_date, e.status AS event_status,
            c.full_name AS client_name, c.whatsapp_number,
            rb.id AS rental_booking_id, p.package_name, rb.total_amount, rb.deposit_required,
            rb.balance_due_date, rb.payment_status,
            COALESCE(pv.verified_paid, 0)::bigint AS verified_paid,
            (rb.total_amount - COALESCE(pv.verified_paid, 0))::bigint AS outstanding_amount
       FROM rental_bookings rb
       JOIN events e ON e.id = rb.event_id
       JOIN clients c ON c.id = e.client_id
       LEFT JOIN packages p ON p.id = rb.package_id
       LEFT JOIN (
         SELECT rental_booking_id, SUM(amount) AS verified_paid
           FROM payments
          WHERE payment_status = 'verified'
          GROUP BY rental_booking_id
       ) pv ON pv.rental_booking_id = rb.id
      WHERE rb.payment_status IN ('unpaid', 'deposit_paid')
        AND e.status = ANY($1::text[])
      ORDER BY e.event_date ASC, e.id ASC
      LIMIT 100`,
    [ACTIVE_EVENT_STATUSES]
  );
  return rows;
}

module.exports = {
  create,
  findByEventIdForUpdate,
  updatePaymentStatus,
  updateBalanceDueDateByEventId,
  findUnpaid,
};
