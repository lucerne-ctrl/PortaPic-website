const pool = require('../config/db');

/**
 * Monthly KPIs, attributed by event_date falling inside [startDate, endDate).
 */
async function getMonthlySummary(startDate, endDate, db = pool) {
  const { rows } = await db.query(
    `WITH month_events AS (
       SELECT id, business_model, status
         FROM events
        WHERE event_date >= $1::date AND event_date < $2::date
     ),
     booking_counts AS (
       SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS active,
              COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
              COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
              COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
              COUNT(*) FILTER (WHERE status = 'rescheduled')::int AS rescheduled,
              COUNT(*) FILTER (WHERE business_model = 'rental' AND status <> 'cancelled')::int AS rental,
              COUNT(*) FILTER (WHERE business_model = 'profit_sharing' AND status <> 'cancelled')::int AS profit_sharing
         FROM month_events
     ),
     rental AS (
       SELECT COALESCE(SUM(rb.total_amount) FILTER (WHERE me.status <> 'cancelled'), 0)::bigint AS total_amount,
              COALESCE(SUM(rb.deposit_required) FILTER (WHERE me.status <> 'cancelled'), 0)::bigint AS deposit_required,
              COALESCE(SUM(rb.total_amount) FILTER (WHERE me.status IN ('confirmed', 'completed')), 0)::bigint AS revenue,
              COALESCE(SUM(rb.total_amount) FILTER (WHERE me.status = 'pending'), 0)::bigint AS pending_pipeline,
              COUNT(*) FILTER (WHERE rb.payment_status = 'fully_paid' AND me.status <> 'cancelled')::int AS fully_paid_count,
              COUNT(*) FILTER (WHERE rb.payment_status = 'deposit_paid' AND me.status <> 'cancelled')::int AS deposit_paid_count,
              COUNT(*) FILTER (WHERE rb.payment_status = 'unpaid' AND me.status <> 'cancelled')::int AS unpaid_count
         FROM month_events me
         JOIN rental_bookings rb ON rb.event_id = me.id
     ),
     profit_sharing AS (
       SELECT COUNT(*)::int AS agreements_count,
              COALESCE(SUM(psa.transport_fee) FILTER (WHERE me.status IN ('confirmed', 'completed')), 0)::bigint AS transport_fees
         FROM month_events me
         JOIN profit_sharing_agreements psa ON psa.event_id = me.id
        WHERE me.business_model = 'profit_sharing' AND me.status <> 'cancelled'
     )
     SELECT row_to_json(bc) AS bookings,
            row_to_json(r) AS rental,
            row_to_json(ps) AS profit_sharing
       FROM booking_counts bc, rental r, profit_sharing ps`,
    [startDate, endDate]
  );
  return rows[0];
}

module.exports = { getMonthlySummary };
