const pool = require('../config/db');

const getHealth = (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
};

const getDbHealth = async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: result.rows[0].now,
    });
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(500).json({
      ok: false,
      status: 'error',
      error: 'Database unavailable',
      message: 'Database unavailable',
    });
  }
};

module.exports = {
  getHealth,
  getDbHealth,
};
