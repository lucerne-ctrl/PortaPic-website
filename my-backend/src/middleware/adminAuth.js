const { isProduction, safeEqual, verifyAdminJwt, getAdminCookie } = require('../utils/adminJwt');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getAllowedAdminOrigins(req) {
  const origins = new Set(
    [
      process.env.FRONTEND_ORIGIN || '',
      process.env.ALLOWED_ORIGINS || '',
      isProduction ? 'https://portapic.id,https://www.portapic.id,https://portapic-website.vercel.app' : '',
    ]
      .join(',')
      .split(',')
      .map((o) => o.trim().toLowerCase())
      .filter(Boolean)
  );

  const reqHost = String(req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (reqHost) origins.add(`${proto}://${reqHost}`);

  return origins;
}

function enforceAdminCsrf(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  // Defense-in-depth 1: Require custom non-simple header
  if (req.get('X-Requested-With') !== 'PortaPicAdmin') {
    return res.status(403).json({
      status: 'error',
      message: 'Forbidden: missing required admin header.',
    });
  }

  // Defense-in-depth 2: Strictly validate Origin (or Referer fallback)
  const rawOrigin = req.get('Origin') || req.get('Referer') || '';
  if (!rawOrigin) {
    return res.status(403).json({
      status: 'error',
      message: 'Forbidden: missing origin header.',
    });
  }

  let parsedOrigin = '';
  try {
    parsedOrigin = new URL(rawOrigin).origin.toLowerCase();
  } catch (_) {
    return res.status(403).json({
      status: 'error',
      message: 'Forbidden: invalid origin header.',
    });
  }

  const allowed = getAllowedAdminOrigins(req);
  const isDevLocal =
    !isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(parsedOrigin);

  if (!allowed.has(parsedOrigin) && !isDevLocal) {
    return res.status(403).json({
      status: 'error',
      message: 'Forbidden: origin mismatch.',
    });
  }

  return next();
}

function requireAdmin(req, res, next) {
  const cookieToken = getAdminCookie(req);
  if (cookieToken) {
    const claims = verifyAdminJwt(cookieToken);
    if (claims) {
      req.admin = claims;
      return next();
    }
  }

  const expected = process.env.ADMIN_API_KEY;
  const provided = req.get('x-admin-key');

  if (expected && typeof provided === 'string' && provided && safeEqual(provided, expected)) {
    req.admin = { sub: 'api-key', role: 'admin' };
    return next();
  }

  return res.status(401).json({ status: 'error', message: 'Unauthorized' });
}

module.exports = requireAdmin;
module.exports.requireAdmin = requireAdmin;
module.exports.enforceAdminCsrf = enforceAdminCsrf;
