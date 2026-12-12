const { isProduction, verifyAdminJwtActive, getAdminCookie } = require('../utils/adminJwt');

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function toHttpsOrigin(hostOrUrl) {
  const raw = String(hostOrUrl || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.origin.toLowerCase();
  } catch (_) {
    return '';
  }
}

function getAllowedAdminOrigins() {
  const origins = new Set(
    [
      process.env.FRONTEND_ORIGIN || '',
      process.env.ALLOWED_ORIGINS || '',
      isProduction ? 'https://portapic.id,https://www.portapic.id,https://portapic-website.vercel.app' : '',
    ]
      .join(',')
      .split(',')
      .map((o) => toHttpsOrigin(o))
      .filter(Boolean)
  );

  // Explicit Vercel deployment URLs (never reflect untrusted x-forwarded-host)
  [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].forEach(
    (vHost) => {
      const origin = toHttpsOrigin(vHost);
      if (origin) origins.add(origin);
    }
  );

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

  const allowed = getAllowedAdminOrigins();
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

async function requireAdmin(req, res, next) {
  try {
    const cookieToken = getAdminCookie(req);
    if (cookieToken) {
      const claims = await verifyAdminJwtActive(cookieToken);
      if (claims) {
        req.admin = claims;
        return next();
      }
    }
    return res.status(401).json({ status: 'error', message: 'Unauthorized' });
  } catch (err) {
    return next(err);
  }
}

module.exports = requireAdmin;
module.exports.requireAdmin = requireAdmin;
module.exports.enforceAdminCsrf = enforceAdminCsrf;
module.exports.getAllowedAdminOrigins = getAllowedAdminOrigins;
