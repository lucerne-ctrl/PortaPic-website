const pool = require('../config/db');

async function create(payment, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO payments (
       rental_booking_id, amount, payment_type, payment_method, proof_image_url,
       payment_date, payment_status, notes
     )
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, now()), $7, $8)
     RETURNING id, rental_booking_id, amount, payment_type, payment_method, proof_image_url,
               payment_date, payment_status, notes`,
    [
      payment.rental_booking_id,
      payment.amount,
      payment.payment_type,
      payment.payment_method,
      payment.proof_image_url,
      payment.payment_date,
      payment.payment_status,
      payment.notes,
    ]
  );
  return rows[0];
}

async function sumVerifiedByRentalBooking(rentalBookingId, db = pool) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS verified_total
       FROM payments
      WHERE rental_booking_id = $1 AND payment_status = 'verified'`,
    [rentalBookingId]
  );
  return rows[0].verified_total;
}

module.exports = { create, sumVerifiedByRentalBooking };
