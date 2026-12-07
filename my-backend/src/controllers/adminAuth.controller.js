const crypto = require('crypto');
const pool = require('../config/db');
const {
  isProduction,
  ADMIN_COOKIE_NAME,
  TOKEN_TTL_SECONDS,
  getValidatedJwtSecret,
  verifyPasswordConstantTime,
  signAdminJwt,
  verifyAdminJwt,
  revokeJti,
  getAdminCookie,
} = require('../utils/adminJwt');

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MINUTES = 15;
const LOCKOUT_WINDOW_MS = LOCKOUT_WINDOW_MINUTES * 60 * 1000;
const ALLOWED_LOGIN_KEYS = new Set(['password', 'website']);

let attemptsTableEnsured = false;

async function ensureAttemptsTable() {
  if (attemptsTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_login_attempts (
      id BIGSERIAL PRIMARY KEY,
      ip_hash TEXT NOT NULL,
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      success BOOLEAN NOT NULL DEFAULT FALSE
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_ip_time
      ON admin_login_attempts (ip_hash, attempted_at DESC)
  `);
  attemptsTableEnsured = true;
}

function extractClientIp(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return String(req.ip || (req.socket && req.socket.remoteAddress) || 'unknown');
}

function hashClientIp(ip, secret) {
  return crypto.createHmac('sha256', secret).update(ip, 'utf8').digest('hex');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  };
}

async function login(req, res) {
  // Startup / environment guard: refuse login if JWT_SECRET is missing or weak
  const jwtSecret = getValidatedJwtSecret();
  if (!jwtSecret) {
    return res.status(503).json({
      status: 'error',
      error: 'Autentikasi admin belum dikonfigurasi dengan aman di server.',
      message: 'Autentikasi admin belum dikonfigurasi dengan aman di server.',
    });
  }

  // Strict request body validation (only password + optional website honeypot)
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ status: 'error', message: 'Permintaan tidak valid.' });
  }
  const keys = Object.keys(body);
  if (keys.length === 0 || keys.length > 2 || !keys.every((k) => ALLOWED_LOGIN_KEYS.has(k))) {
    return res.status(400).json({ status: 'error', message: 'Field permintaan tidak valid.' });
  }
  const provided = body.password;
  const honeypot = body.website;
  if (typeof provided !== 'string' || provided.length < 1 || provided.length > 128) {
    return res.status(400).json({ status: 'error', message: 'Format password tidak valid.' });
  }
  if (honeypot !== undefined && (typeof honeypot !== 'string' || honeypot.length > 256)) {
    return res.status(400).json({ status: 'error', message: 'Permintaan tidak valid.' });
  }

  const clientIp = extractClientIp(req);
  const ipHash = hashClientIp(clientIp, jwtSecret);

  const countSql = `
    SELECT
      COUNT(*)::int AS fail_count,
      MIN(attempted_at) AS oldest_attempt
    FROM admin_login_attempts
    WHERE ip_hash = $1
      AND success = FALSE
      AND attempted_at >= NOW() - INTERVAL '15 minutes'
  `;

  // Run single indexed SELECT directly; only run DDL table creation if table doesn't exist yet (42P01)
  let attemptRes;
  try {
    attemptRes = await pool.query(countSql, [ipHash]);
  } catch (err) {
    if (err && err.code === '42P01') {
      attemptsTableEnsured = false;
      await ensureAttemptsTable();
      attemptRes = await pool.query(countSql, [ipHash]);
    } else {
      throw err;
    }
  }

  // Opportunistically prune rows older than 24 hours on ~10% of requests (non-blocking)
  if (Math.random() < 0.1) {
    pool
      .query(`DELETE FROM admin_login_attempts WHERE attempted_at < NOW() - INTERVAL '24 hours'`)
      .catch(() => {});
  }

  const attemptRows = attemptRes.rows;
  const failCount = attemptRows[0] ? attemptRows[0].fail_count : 0;
  const oldestAttempt = attemptRows[0] ? attemptRows[0].oldest_attempt : null;

  if (failCount >= MAX_FAILED_ATTEMPTS && oldestAttempt) {
    const windowEndsAt = new Date(oldestAttempt).getTime() + LOCKOUT_WINDOW_MS;
    const retryAfter = Math.max(1, Math.ceil((windowEndsAt - Date.now()) / 1000));
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      status: 'error',
      error: 'Terlalu banyak percobaan login. Coba lagi nanti.',
      message: `Terlalu banyak percobaan. Coba lagi dalam ${retryAfter} detik.`,
      retryAfter,
    });
  }

  // Honeypot trap: if bot populated hidden decoy field, log failure and return generic 401
  if (typeof honeypot === 'string' && honeypot.trim().length > 0) {
    await Promise.all([
      pool.query(`INSERT INTO admin_login_attempts (ip_hash, success) VALUES ($1, FALSE)`, [ipHash]),
      sleep(40 + crypto.randomInt(0, 71)),
    ]);
    return res.status(401).json({
      status: 'error',
      message: 'Password salah. Silakan periksa kembali.',
    });
  }

  const matched = verifyPasswordConstantTime(provided);
  if (matched === null) {
    return res.status(503).json({
      status: 'error',
      message: 'Password admin belum dikonfigurasi di server.',
    });
  }

  if (!matched) {
    // Run failure insert + timing jitter in parallel
    await Promise.all([
      pool.query(`INSERT INTO admin_login_attempts (ip_hash, success) VALUES ($1, FALSE)`, [ipHash]),
      sleep(40 + crypto.randomInt(0, 71)),
    ]);
    return res.status(401).json({
      status: 'error',
      message: 'Password salah. Silakan periksa kembali.',
    });
  }

  // Only clear failed attempts when there actually were recent failures (keeps clean logins at 1 DB query!)
  if (failCount > 0) {
    await pool.query(
      `DELETE FROM admin_login_attempts WHERE ip_hash = $1 AND success = FALSE`,
      [ipHash]
    );
  }

  const token = signAdminJwt({ role: 'admin' });
  res.cookie(ADMIN_COOKIE_NAME, token, getCookieOptions());
  return res.status(200).json({
    status: 'ok',
    authenticated: true,
    message: 'Login berhasil! Membuka dashboard...',
  });
}

function me(req, res) {
  res.set('Cache-Control', 'no-store');
  const token = getAdminCookie(req);
  const claims = verifyAdminJwt(token);
  if (!claims) {
    return res.status(401).json({
      status: 'error',
      authenticated: false,
      message: 'Unauthorized',
    });
  }
  return res.status(200).json({
    authenticated: true,
  });
}

function logout(req, res) {
  const token = getAdminCookie(req);
  const claims = verifyAdminJwt(token);
  if (claims && claims.jti) {
    revokeJti(claims.jti, claims.exp);
  }
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/',
  });
  return res.status(200).json({
    status: 'ok',
    authenticated: false,
    message: 'Logout berhasil.',
  });
}

module.exports = {
  login,
  me,
  logout,
};
