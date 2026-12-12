const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const pool = require('../config/db');
const { extractClientIp } = require('../utils/clientIp');

const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => extractClientIp(req),
  message: {
    status: 'error',
    error: 'Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.',
    message: 'Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.',
  },
});

// Cold-start cached promise to ensure api_rate_limits table exists in Neon
let rateLimitTablePromise = null;

function ensureRateLimitsTable() {
  if (!rateLimitTablePromise) {
    rateLimitTablePromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS api_rate_limits (
          bucket_key TEXT PRIMARY KEY,
          count INT NOT NULL,
          reset_at TIMESTAMPTZ NOT NULL
        )
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_api_rate_limits_reset_at
          ON api_rate_limits (reset_at)
      `);
    })().catch((err) => {
      rateLimitTablePromise = null;
      throw err;
    });
  }
  return rateLimitTablePromise;
}

function hashRateLimitIp(ip) {
  const secret = process.env.JWT_SECRET || 'portapic-public-rl';
  return crypto.createHmac('sha256', secret).update(String(ip), 'utf8').digest('hex');
}

function createPersistentLimiter({ prefix, windowMs, max, message }) {
  return async function persistentRateLimit(req, res, next) {
    try {
      await ensureRateLimitsTable();
      const ipHash = hashRateLimitIp(extractClientIp(req));
      const bucketKey = `${prefix}:${ipHash}`;

      const { rows } = await pool.query(
        `INSERT INTO api_rate_limits (bucket_key, count, reset_at)
         VALUES ($1, 1, NOW() + ($2::int * INTERVAL '1 millisecond'))
         ON CONFLICT (bucket_key) DO UPDATE
           SET count = CASE
                 WHEN api_rate_limits.reset_at <= NOW() THEN 1
                 ELSE api_rate_limits.count + 1
               END,
               reset_at = CASE
                 WHEN api_rate_limits.reset_at <= NOW() THEN NOW() + ($2::int * INTERVAL '1 millisecond')
                 ELSE api_rate_limits.reset_at
               END
         RETURNING count, reset_at`,
        [bucketKey, windowMs]
      );

      // Opportunistically prune expired buckets (non-blocking)
      if (Math.random() < 0.05) {
        pool
          .query(`DELETE FROM api_rate_limits WHERE reset_at < NOW()`)
          .catch(() => {});
      }

      const row = rows[0];
      const count = row ? Number(row.count) : 1;
      const resetAtMs = row ? new Date(row.reset_at).getTime() : Date.now() + windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000));

      res.set('RateLimit-Limit', String(max));
      res.set('RateLimit-Remaining', String(Math.max(0, max - count)));
      res.set('RateLimit-Reset', String(retryAfterSec));

      if (count > max) {
        res.set('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          status: 'error',
          error: message,
          message,
          retryAfter: retryAfterSec,
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

const bookingLimiter = createPersistentLimiter({
  prefix: 'booking',
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: 'Terlalu banyak pengajuan booking dari IP ini. Silakan coba lagi dalam 15 menit.',
});

const uploadLimiter = createPersistentLimiter({
  prefix: 'upload',
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: 'Terlalu banyak permintaan upload dari IP ini. Silakan coba lagi dalam 15 menit.',
});

module.exports = {
  publicReadLimiter,
  bookingLimiter,
  uploadLimiter,
};
