const express = require('express');
const adminAuth = require('../middleware/adminAuth');
const adminBookingController = require('../controllers/adminBooking.controller');
const blockedDateController = require('../controllers/blockedDate.controller');
const reportController = require('../controllers/report.controller');
const aiAssistantController = require('../controllers/aiAssistant.controller');

const router = express.Router();

// Every /api/admin/* route requires a valid x-admin-key header
router.use(adminAuth);

router.get('/bookings', adminBookingController.listBookings);
router.get('/bookings/:id', adminBookingController.getBooking);
router.patch('/bookings/:id/status', adminBookingController.updateBookingStatus);
router.post('/bookings/:id/payments', adminBookingController.recordPayment);

router.get('/blocked-dates', blockedDateController.listBlockedDates);
router.post('/blocked-dates', blockedDateController.createBlockedDate);
router.delete('/blocked-dates/:date', blockedDateController.deleteBlockedDate);

router.get('/reports/summary', reportController.getSummary);

router.post('/ai/query', aiAssistantController.query);

module.exports = router;
