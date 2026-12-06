const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const { enforceAdminCsrf } = require('../middleware/adminAuth');
const adminAuthController = require('../controllers/adminAuth.controller');
const adminDashboardController = require('../controllers/adminDashboard.controller');
const adminBookingController = require('../controllers/adminBooking.controller');
const blockedDateController = require('../controllers/blockedDate.controller');
const reportController = require('../controllers/report.controller');
const catalogController = require('../controllers/catalog.controller');

const router = express.Router();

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

// Public admin auth endpoints (cookie-based JWT + persistent Neon per-IP rate limiting)
router.post('/login', adminAuthController.login);
router.get('/me', adminAuthController.me);
router.post('/logout', adminAuthController.logout);

// Every other /api/admin/* route requires a valid JWT cookie or x-admin-key header
router.use(requireAdmin);

router.get('/verify', (req, res) => {
  res.json({ status: 'ok', message: 'Authenticated' });
});

router.get('/bookings', adminDashboardController.listBookings);
router.get('/bookings/:id', adminDashboardController.getBookingDetail);
router.patch('/bookings/:id', adminBookingController.updateBooking);
router.patch('/bookings/:id/status', adminDashboardController.updateBookingStatus);

router.get('/schedule', adminDashboardController.getAdminSchedule);
router.post('/schedule/block', adminDashboardController.blockDate);
router.delete('/schedule/block/:date', adminDashboardController.unblockDate);

router.get('/blocked-dates', blockedDateController.listBlockedDates);
router.post('/blocked-dates', blockedDateController.createBlockedDate);
router.delete('/blocked-dates/:id', blockedDateController.deleteBlockedDate);

router.get('/reports/summary', reportController.getSummary);

router.post('/packages', catalogController.createPackage);
router.patch('/packages/:id', catalogController.updatePackage);
router.post('/frame-templates', catalogController.createFrameTemplate);
router.patch('/frame-templates/:id', catalogController.updateFrameTemplate);

module.exports = router;
