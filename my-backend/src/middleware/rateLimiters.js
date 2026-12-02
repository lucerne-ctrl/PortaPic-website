const rateLimit = require('express-rate-limit');

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Terlalu banyak pengajuan booking dari IP ini. Silakan coba lagi dalam 15 menit.',
  },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    message: 'Terlalu banyak permintaan upload dari IP ini. Silakan coba lagi dalam 15 menit.',
  },
});

module.exports = {
  bookingLimiter,
  uploadLimiter,
};
