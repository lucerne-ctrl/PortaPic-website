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

module.exports = { findActive, findActiveById };
