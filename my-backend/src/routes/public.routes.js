const express = require('express');
const catalogController = require('../controllers/catalog.controller');
const calendarController = require('../controllers/calendar.controller');
const bookingController = require('../controllers/booking.controller');

const router = express.Router();

router.get('/packages', catalogController.listPackages);
router.get('/frame-templates', catalogController.listFrameTemplates);
router.get('/calendar', calendarController.getCalendar);
router.post('/bookings', bookingController.createBooking);

module.exports = router;
