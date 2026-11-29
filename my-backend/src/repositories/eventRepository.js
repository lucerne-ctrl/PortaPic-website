const pool = require('../config/db');

async function getMaxBookingSequence(prefix, db = pool) {
  const { rows } = await db.query(
    `SELECT COALESCE(MAX(split_part(booking_code, '-', 3)::int), 0)::int AS max_seq
       FROM events
      WHERE booking_code LIKE $1 || '%'
        AND split_part(booking_code, '-', 3) ~ '^[0-9]+$'`,
    [prefix]
  );
  return rows[0].max_seq;
}

async function create(event, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO events (
       booking_code, client_id, business_model, event_name, event_type, event_date,
       start_time, end_time, location_name, maps_link, distance_km, estimated_guests,
       status, agreed_to_terms, additional_notes
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending', $13, $14)
     RETURNING id, booking_code, business_model, event_name, event_type, event_date,
               start_time, end_time, location_name, maps_link, distance_km,
               estimated_guests, status, created_at`,
    [
      event.booking_code,
      event.client_id,
      event.business_model,
      event.event_name,
      event.event_type,
      event.event_date,
      event.start_time,
      event.end_time,
      event.location_name,
      event.maps_link,
      event.distance_km,
      event.estimated_guests,
      event.agreed_to_terms,
      event.additional_notes,
    ]
  );
  return rows[0];
}

async function findByIdForUpdate(id, db) {
  const { rows } = await db.query(
    `SELECT id, booking_code, business_model, event_date, status
       FROM events
      WHERE id = $1
      FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

async function existsById(id, db = pool) {
  const { rows } = await db.query(`SELECT business_model FROM events WHERE id = $1`, [id]);
  return rows[0] || null;
}

async function updateStatusAndDate(id, status, eventDate, db = pool) {
  const { rows } = await db.query(
    `UPDATE events
        SET status = $2, event_date = $3::date, updated_at = now()
      WHERE id = $1
      RETURNING id, booking_code, business_model, event_name, event_date,
                start_time, end_time, location_name, status, updated_at`,
    [id, status, eventDate]
  );
  return rows[0];
}

function buildListFilters({ status, businessModel, startDate, endDate, search }) {
  const conditions = [];
  const params = [];
  if (status) {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (businessModel) {
    params.push(businessModel);
    conditions.push(`e.business_model = $${params.length}`);
  }
  if (startDate) {
    params.push(startDate);
    conditions.push(`e.event_date >= $${params.length}::date`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`e.event_date < $${params.length}::date`);
  }
  if (search) {
    params.push(`%${search}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(e.booking_code ILIKE ${p} OR e.event_name ILIKE ${p} OR e.location_name ILIKE ${p} OR c.full_name ILIKE ${p} OR c.whatsapp_number ILIKE ${p} OR COALESCE(c.organization_name, '') ILIKE ${p})`
    );
  }
  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

async function list(filters, db = pool) {
  const { where, params } = buildListFilters(filters);
  params.push(filters.limit, filters.offset);
  const { rows } = await db.query(
    `SELECT e.id, e.booking_code, e.business_model, e.event_name, e.event_type, e.event_date,
            e.start_time, e.end_time, e.location_name, e.distance_km, e.estimated_guests,
            e.status, e.created_at,
            c.id AS client_id, c.client_type, c.full_name AS client_name, c.organization_name,
            c.whatsapp_number, c.email AS client_email,
            rb.id AS rental_booking_id, rb.package_id, p.package_name, rb.total_amount,
            rb.deposit_required, rb.balance_due_date, rb.payment_status,
            psa.id AS profit_sharing_id, psa.session_price, psa.share_percentage,
            psa.min_session_threshold, psa.transport_fee AS ps_transport_fee,
            psa.mou_status, psa.settlement_status,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id', ft.id, 'template_code', ft.template_code,
                       'template_name', ft.template_name, 'print_size', ft.print_size,
                       'grid_count', ft.grid_count
                     ) ORDER BY ft.template_code)
                FROM event_frame_templates eft
                JOIN frame_templates ft ON ft.id = eft.template_id
               WHERE eft.event_id = e.id
            ), '[]'::json) AS frame_templates,
            cfr.id AS custom_frame_id, cfr.frame_theme, cfr.print_size AS custom_frame_print_size,
            cfr.design_status AS custom_frame_status, cfr.final_frame_url AS custom_frame_final_url,
            COUNT(*) OVER()::int AS total_count
       FROM events e
       JOIN clients c ON c.id = e.client_id
       LEFT JOIN rental_bookings rb ON rb.event_id = e.id
       LEFT JOIN packages p ON p.id = rb.package_id
       LEFT JOIN profit_sharing_agreements psa ON psa.event_id = e.id
       LEFT JOIN custom_frame_requests cfr ON cfr.event_id = e.id
       ${where}
      ORDER BY e.event_date DESC, e.start_time DESC, e.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

async function countByStatus({ businessModel } = {}, db = pool) {
  const { rows } = await db.query(
    `SELECT status, COUNT(*)::int AS count
       FROM events
      WHERE ($1::text IS NULL OR business_model = $1::text)
      GROUP BY status
      ORDER BY status`,
    [businessModel || null]
  );
  return rows;
}

async function findDetailById(id, db = pool) {
  const { rows } = await db.query(
    `SELECT e.id, e.booking_code, e.business_model, e.event_name, e.event_type, e.event_date,
            e.start_time, e.end_time, e.location_name, e.maps_link, e.distance_km,
            e.estimated_guests, e.status, e.agreed_to_terms, e.additional_notes,
            e.created_at, e.updated_at,
            json_build_object(
              'id', c.id, 'client_type', c.client_type, 'full_name', c.full_name,
              'organization_name', c.organization_name, 'whatsapp_number', c.whatsapp_number,
              'email', c.email, 'created_at', c.created_at
            ) AS client,
            (SELECT row_to_json(r) FROM (
               SELECT rb.id, rb.package_id, p.package_name, p.pricing_type, p.duration_hours,
                      p.print_quota_sheets, rb.package_price_snapshot, rb.extra_hours,
                      rb.extra_hours_fee, rb.transport_fee, rb.discount_amount, rb.total_amount,
                      rb.deposit_required, rb.balance_due_date, rb.payment_status, rb.created_at
                 FROM rental_bookings rb
                 LEFT JOIN packages p ON p.id = rb.package_id
                WHERE rb.event_id = e.id
             ) r) AS rental,
            (SELECT row_to_json(psa) FROM profit_sharing_agreements psa
              WHERE psa.event_id = e.id) AS profit_sharing,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id', ft.id, 'template_code', ft.template_code,
                       'template_name', ft.template_name, 'print_size', ft.print_size,
                       'grid_count', ft.grid_count, 'preview_image_url', ft.preview_image_url
                     ) ORDER BY ft.template_code)
                FROM event_frame_templates eft
                JOIN frame_templates ft ON ft.id = eft.template_id
               WHERE eft.event_id = e.id
            ), '[]'::json) AS frame_templates,
            (SELECT row_to_json(cfr) FROM custom_frame_requests cfr
              WHERE cfr.event_id = e.id) AS custom_frame
       FROM events e
       JOIN clients c ON c.id = e.client_id
      WHERE e.id = $1`,
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  getMaxBookingSequence,
  create,
  findByIdForUpdate,
  existsById,
  updateStatusAndDate,
  list,
  countByStatus,
  findDetailById,
};
