const express = require('express');
const adminAuth = require('../middleware/adminAuth');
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

// Every /api/admin/* route requires a valid x-admin-key header
router.use(adminAuth);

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
