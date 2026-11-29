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

async function create(tpl, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO frame_templates (
       template_code, template_name, print_size, grid_count, preview_image_url, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, template_code, template_name, print_size, grid_count,
               preview_image_url, is_active, created_at`,
    [
      tpl.template_code,
      tpl.template_name,
      tpl.print_size,
      tpl.grid_count,
      tpl.preview_image_url,
      tpl.is_active,
    ]
  );
  return rows[0];
}

async function updateById(id, fields, db = pool) {
  const allowed = [
    'template_code',
    'template_name',
    'print_size',
    'grid_count',
    'preview_image_url',
    'is_active',
  ];
  const sets = [];
  const params = [id];
  for (const key of allowed) {
    if (fields[key] !== undefined) {
      params.push(fields[key]);
      sets.push(`${key} = $${params.length}`);
    }
  }
  if (!sets.length) return null;
  const { rows } = await db.query(
    `UPDATE frame_templates
        SET ${sets.join(', ')}
      WHERE id = $1
      RETURNING id, template_code, template_name, print_size, grid_count,
                preview_image_url, is_active, created_at`,
    params
  );
  return rows[0] || null;
}

module.exports = { findActive, findActiveByIds, attachToEvent, create, updateById };
