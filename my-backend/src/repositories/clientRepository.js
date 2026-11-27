const pool = require('../config/db');

async function create(client, db = pool) {
  const { rows } = await db.query(
    `INSERT INTO clients (client_type, full_name, organization_name, whatsapp_number, email)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, client_type, full_name, organization_name, whatsapp_number, email`,
    [client.client_type, client.full_name, client.organization_name, client.whatsapp_number, client.email]
  );
  return rows[0];
}

module.exports = { create };
