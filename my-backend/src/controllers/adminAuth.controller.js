const crypto = require('crypto');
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

// Global consecutive-failure lockout (blocks distributed multi-IP brute-force)
const GLOBAL_MAX_FAILURES = 10;
const GLOBAL_LOCK_MS = 60 * 1000;
let globalConsecutiveFailures = 0;
let globalLockUntil = 0;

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
  if (!getValidatedJwtSecret()) {
    return res.status(503).json({
      status: 'error',
      message: 'Autentikasi admin belum dikonfigurasi dengan aman di server.',
    });
  }

  // Global distributed brute-force cooldown check
  if (Date.now() < globalLockUntil) {
    const retryAfter = Math.max(1, Math.ceil((globalLockUntil - Date.now()) / 1000));
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      status: 'error',
      message: `Terlalu banyak percobaan. Coba lagi dalam ${retryAfter} detik.`,
      retryAfter,
    });
  }

  // Strict request body validation (reject unexpected fields or invalid length)
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ status: 'error', message: 'Permintaan tidak valid.' });
  }
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'password') {
    return res.status(400).json({ status: 'error', message: 'Field permintaan tidak valid.' });
  }
  const provided = body.password;
  if (typeof provided !== 'string' || provided.length < 1 || provided.length > 128) {
    return res.status(400).json({ status: 'error', message: 'Format password tidak valid.' });
  }

  const matched = verifyPasswordConstantTime(provided);
  if (matched === null) {
    return res.status(503).json({
      status: 'error',
      message: 'Password admin belum dikonfigurasi di server.',
    });
  }

  if (!matched) {
    globalConsecutiveFailures += 1;
    if (globalConsecutiveFailures >= GLOBAL_MAX_FAILURES) {
      globalLockUntil = Date.now() + GLOBAL_LOCK_MS;
      globalConsecutiveFailures = 0;
    }
    // Randomized 40ms-110ms jitter to mask processing timing variance
    await sleep(40 + crypto.randomInt(0, 71));
    return res.status(401).json({
      status: 'error',
      message: 'Password salah. Silakan periksa kembali.',
    });
  }

  globalConsecutiveFailures = 0;
  globalLockUntil = 0;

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
