const rateLimit = require('express-rate-limit');

const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: 'Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.',
    message: 'Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.',
  },
});

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: 'Terlalu banyak pengajuan booking dari IP ini. Silakan coba lagi dalam 15 menit.',
    message: 'Terlalu banyak pengajuan booking dari IP ini. Silakan coba lagi dalam 15 menit.',
  },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    error: 'Terlalu banyak permintaan upload dari IP ini. Silakan coba lagi dalam 15 menit.',
    message: 'Terlalu banyak permintaan upload dari IP ini. Silakan coba lagi dalam 15 menit.',
  },
});

module.exports = {
  publicReadLimiter,
  bookingLimiter,
  uploadLimiter,
};
