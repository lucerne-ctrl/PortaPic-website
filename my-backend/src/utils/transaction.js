const pool = require('../config/db');

/**
 * Runs `work(client)` inside BEGIN / COMMIT, rolling back on any error.
 * The callback must use the provided client for every query in the transaction.
 */
async function withTransaction(work) {
  const client = await pool.connect();
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      releaseError = rollbackErr; // destroy the broken connection instead of returning it to the pool
    }
    throw err;
  } finally {
    client.release(releaseError);
  }
}

module.exports = { withTransaction };
