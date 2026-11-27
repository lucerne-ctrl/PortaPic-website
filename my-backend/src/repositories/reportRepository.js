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
       SELECT COALESCE(SUM(rb.total_amount) FILTER (WHERE me.status IN ('confirmed', 'completed')), 0)::bigint AS revenue,
              COALESCE(SUM(rb.total_amount) FILTER (WHERE me.status = 'pending'), 0)::bigint AS pending_pipeline
         FROM month_events me
         JOIN rental_bookings rb ON rb.event_id = me.id
     ),
     rental_payments AS (
       SELECT COALESCE(SUM(p.amount), 0)::bigint AS verified
         FROM month_events me
         JOIN rental_bookings rb ON rb.event_id = me.id
         JOIN payments p ON p.rental_booking_id = rb.id AND p.payment_status = 'verified'
     ),
     sales AS (
       SELECT event_id, SUM(gross_amount) AS gross, SUM(photo_session_qty) AS sessions
         FROM sales_transactions
        WHERE event_id IN (SELECT id FROM month_events)
        GROUP BY event_id
     ),
     profit_sharing AS (
       SELECT COALESCE(SUM(s.gross), 0)::bigint AS gross_sales,
              COALESCE(SUM(s.sessions), 0)::bigint AS total_sessions,
              COALESCE(ROUND(SUM(s.gross * psa.share_percentage / 100)), 0)::bigint AS organizer_share_payout,
              COALESCE(SUM(psa.transport_fee) FILTER (WHERE me.status IN ('confirmed', 'completed')), 0)::bigint AS transport_fees
         FROM month_events me
         JOIN profit_sharing_agreements psa ON psa.event_id = me.id
         LEFT JOIN sales s ON s.event_id = me.id
        WHERE me.business_model = 'profit_sharing' AND me.status <> 'cancelled'
     ),
     expense_categories AS (
       SELECT ee.category, SUM(ee.amount)::bigint AS amount
         FROM event_expenses ee
         JOIN month_events me ON me.id = ee.event_id
        GROUP BY ee.category
     ),
     expenses AS (
       SELECT COALESCE(SUM(amount), 0)::bigint AS total,
              COALESCE(json_object_agg(category, amount) FILTER (WHERE category IS NOT NULL), '{}'::json) AS by_category
         FROM expense_categories
     )
     SELECT row_to_json(bc) AS bookings,
            row_to_json(r) AS rental,
            rp.verified AS rental_payments_verified,
            row_to_json(ps) AS profit_sharing,
            ex.total AS expenses_total,
            ex.by_category AS expenses_by_category
       FROM booking_counts bc, rental r, rental_payments rp, profit_sharing ps, expenses ex`,
    [startDate, endDate]
  );
  return rows[0];
}

module.exports = { getMonthlySummary };
