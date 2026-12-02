const fs = require('fs');
const path = require('path');
require('../src/config/env');
const pool = require('../src/config/db');

async function runMigrations() {
  const sqlDir = path.resolve(__dirname, '../sql');
  const files = fs
    .readdirSync(sqlDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  try {
    for (const file of files) {
      const sql = fs.readFileSync(path.join(sqlDir, file), 'utf8');
      await pool.query(sql);
      console.log(`Migration applied: ${file}`);
    }
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
