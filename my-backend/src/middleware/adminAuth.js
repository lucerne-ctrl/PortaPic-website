const crypto = require('crypto');
const { HttpError, unauthorized } = require('../utils/httpError');

// Constant-time comparison (hashing first equalizes lengths)
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function adminAuth(req, res, next) {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) {
    // Fail closed if the server has no key configured
    return next(new HttpError(503, 'Admin API is not configured'));
  }
  const provided = req.get('x-admin-key');
  if (!provided || !safeEqual(provided, expected)) {
    return next(unauthorized('Invalid or missing admin API key'));
  }
  return next();
}

module.exports = adminAuth;
