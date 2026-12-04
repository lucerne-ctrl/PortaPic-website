const express = require('express');
const rateLimit = require('express-rate-limit');
const requireAdmin = require('../middleware/adminAuth');
const { enforceAdminCsrf } = require('../middleware/adminAuth');
const adminAuthController = require('../controllers/adminAuth.controller');
const adminBookingController = require('../controllers/adminBooking.controller');
const blockedDateController = require('../controllers/blockedDate.controller');
const reportController = require('../controllers/report.controller');
const catalogController = require('../controllers/catalog.controller');

const router = express.Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: true,
  handler: (req, res) => {
    const resetTime = req.rateLimit && req.rateLimit.resetTime ? new Date(req.rateLimit.resetTime).getTime() : 0;
    const retryAfter = resetTime > Date.now() ? Math.ceil((resetTime - Date.now()) / 1000) : 900;
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      status: 'error',
      message: `Terlalu banyak percobaan. Coba lagi dalam ${retryAfter} detik.`,
      retryAfter,
    });
  },
});

// Security headers on all /api/admin/* responses
router.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  next();
});

// Enforce CSRF custom header + strict Origin check on all state-changing /api/admin/* methods
router.use(enforceAdminCsrf);

// Public admin auth endpoints (cookie-based JWT)
router.post('/login', adminLoginLimiter, adminAuthController.login);
router.get('/me', adminAuthController.me);
router.post('/logout', adminAuthController.logout);

// Every other /api/admin/* route requires a valid JWT cookie or x-admin-key header
router.use(requireAdmin);

router.get('/verify', (req, res) => {
  res.json({ status: 'ok', message: 'Authenticated' });
});

router.get('/bookings', adminBookingController.listBookings);
router.get('/bookings/:id', adminBookingController.getBooking);
router.patch('/bookings/:id', adminBookingController.updateBooking);
router.patch('/bookings/:id/status', adminBookingController.updateBookingStatus);

router.get('/blocked-dates', blockedDateController.listBlockedDates);
router.post('/blocked-dates', blockedDateController.createBlockedDate);
router.delete('/blocked-dates/:id', blockedDateController.deleteBlockedDate);

router.get('/reports/summary', reportController.getSummary);

router.post('/packages', catalogController.createPackage);
router.patch('/packages/:id', catalogController.updatePackage);
router.post('/frame-templates', catalogController.createFrameTemplate);
router.patch('/frame-templates/:id', catalogController.updateFrameTemplate);

module.exports = router;
