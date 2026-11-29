const pool = require('../config/db');

async function findActive(db = pool) {
  const { rows } = await db.query(
    `SELECT id, package_name, pricing_type, base_price, duration_hours,
            print_quota_sheets, extra_hour_rate, description
       FROM packages
      WHERE is_active = TRUE
      ORDER BY pricing_type, base_price, id`
  );
  return rows;
}

async function findActiveById(id, db = pool) {
  const { rows } = await db.query(
    `SELECT id, package_name, pricing_type, base_price, duration_hours,
            print_quota_sheets, extra_hour_rate
       FROM packages
      WHERE id = $1 AND is_active = TRUE`,
    [id]
  );
  return rows[0] || null;
}

async function create(pkg, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO packages (
       package_name, pricing_type, base_price, duration_hours,
       print_quota_sheets, extra_hour_rate, description, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, package_name, pricing_type, base_price, duration_hours,
               print_quota_sheets, extra_hour_rate, description, is_active, created_at`,
    [
      pkg.package_name,
      pkg.pricing_type,
      pkg.base_price,
      pkg.duration_hours,
      pkg.print_quota_sheets,
      pkg.extra_hour_rate,
      pkg.description,
      pkg.is_active,
    ]
  );
  return rows[0];
}

async function updateById(id, fields, db = pool) {
  const allowed = [
    'package_name',
    'pricing_type',
    'base_price',
    'duration_hours',
    'print_quota_sheets',
    'extra_hour_rate',
    'description',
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
    `UPDATE packages
        SET ${sets.join(', ')}
      WHERE id = $1
      RETURNING id, package_name, pricing_type, base_price, duration_hours,
                print_quota_sheets, extra_hour_rate, description, is_active, created_at`,
    params
  );
  return rows[0] || null;
}

module.exports = { findActive, findActiveById, create, updateById };
