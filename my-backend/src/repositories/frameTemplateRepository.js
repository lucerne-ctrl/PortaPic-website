const pool = require('../config/db');

async function findActive(db = pool) {
  const { rows } = await db.query(
    `SELECT id, template_code, template_name, print_size, grid_count, preview_image_url
       FROM frame_templates
      WHERE is_active = TRUE
      ORDER BY template_code`
  );
  return rows;
}

async function findActiveByIds(ids, db = pool) {
  const { rows } = await db.query(
    `SELECT id, template_code, template_name, print_size, grid_count
       FROM frame_templates
      WHERE id = ANY($1::int[]) AND is_active = TRUE
      ORDER BY template_code`,
    [ids]
  );
  return rows;
}

async function attachToEvent(eventId, templateIds, db = pool) {
  await db.query(
    `INSERT INTO event_frame_templates (event_id, template_id)
     SELECT $1, t.template_id FROM unnest($2::int[]) AS t(template_id)
     ON CONFLICT (event_id, template_id) DO NOTHING`,
    [eventId, templateIds]
  );
}

module.exports = { findActive, findActiveByIds, attachToEvent };
