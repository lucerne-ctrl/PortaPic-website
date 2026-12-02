const express = require('express');
const catalogController = require('../controllers/catalog.controller');
const calendarController = require('../controllers/calendar.controller');
const scheduleController = require('../controllers/schedule.controller');
const bookingController = require('../controllers/booking.controller');
const uploadController = require('../controllers/upload.controller');
const { bookingLimiter, uploadLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.get('/packages', catalogController.listPackages);
router.get('/frame-templates', catalogController.listFrameTemplates);
router.get('/calendar', calendarController.getCalendar);
router.get('/schedule', scheduleController.getSchedule);
router.post('/upload', uploadLimiter, uploadController.uploadMiddleware, uploadController.handleUpload);
router.post('/bookings', bookingLimiter, bookingController.createBooking);

module.exports = router;
