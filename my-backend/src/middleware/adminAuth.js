const crypto = require('crypto');

// Constant-time comparison (hashing first equalizes lengths)
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function adminAuth(req, res, next) {
  const expected = process.env.ADMIN_API_KEY;
  const provided = req.get('x-admin-key');

  if (!expected || typeof provided !== 'string' || !provided || !safeEqual(provided, expected)) {
    return res.status(401).json({ status: 'error', message: 'Unauthorized' });
  }

  return next();
}

module.exports = adminAuth;
