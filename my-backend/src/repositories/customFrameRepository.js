const pool = require('../config/db');
const { ACTIVE_EVENT_STATUSES } = require('../config/constants');

async function create(request, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO custom_frame_requests (
       event_id, frame_theme, print_size, reference_image_urls, desired_elements,
       ornaments, color_palette, design_notes
     )
     VALUES ($1, $2, $3, $4::text[], $5, $6, $7::text[], $8)
     RETURNING id, frame_theme, print_size, design_status`,
    [
      request.event_id,
      request.frame_theme,
      request.print_size,
      request.reference_image_urls,
      request.desired_elements,
      request.ornaments,
      request.color_palette,
      request.design_notes,
    ]
  );
  return rows[0];
}

async function findOpenQueue(today, db = pool) {
  const { rows } = await db.query(
    `SELECT cfr.id, e.id AS event_id, e.booking_code, e.event_name, e.event_date,
            e.status AS event_status, c.full_name AS client_name, c.whatsapp_number,
            cfr.frame_theme, cfr.print_size, cfr.design_status, cfr.created_at,
            (e.event_date - $2::date)::int AS days_until_event
       FROM custom_frame_requests cfr
       JOIN events e ON e.id = cfr.event_id
       JOIN clients c ON c.id = e.client_id
      WHERE cfr.design_status <> 'approved'
        AND e.status = ANY($1::text[])
      ORDER BY e.event_date ASC, cfr.created_at ASC
      LIMIT 100`,
    [ACTIVE_EVENT_STATUSES, today]
  );
  return rows;
}

async function updateByEventId(eventId, { design_status, final_frame_url }, db = pool) {
  const sets = [];
  const params = [eventId];
  if (design_status !== undefined) {
    params.push(design_status);
    sets.push(`design_status = $${params.length}`);
  }
  if (final_frame_url !== undefined) {
    params.push(final_frame_url);
    sets.push(`final_frame_url = $${params.length}`);
  }
  if (!sets.length) return null;
  const { rows } = await db.query(
    `UPDATE custom_frame_requests
        SET ${sets.join(', ')}
      WHERE event_id = $1
      RETURNING id, design_status, final_frame_url`,
    params
  );
  return rows[0] || null;
}

module.exports = { create, findOpenQueue, updateByEventId };
