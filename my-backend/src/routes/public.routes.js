const express = require('express');
const catalogController = require('../controllers/catalog.controller');
const calendarController = require('../controllers/calendar.controller');
const scheduleController = require('../controllers/schedule.controller');
const bookingController = require('../controllers/booking.controller');
const uploadController = require('../controllers/upload.controller');
const { publicReadLimiter, bookingLimiter, uploadLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.get('/packages', publicReadLimiter, catalogController.listPackages);
router.get('/frame-templates', publicReadLimiter, catalogController.listFrameTemplates);
router.get('/calendar', publicReadLimiter, calendarController.getCalendar);
router.get('/schedule', publicReadLimiter, scheduleController.getSchedule);
router.post('/upload', uploadLimiter, uploadController.uploadMiddleware, uploadController.handleUpload);
router.post('/bookings', bookingLimiter, bookingController.createBooking);

module.exports = router;
