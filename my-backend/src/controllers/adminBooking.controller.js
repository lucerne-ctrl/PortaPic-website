const adminBookingService = require('../services/adminBookingService');

async function listBookings(req, res) {
  res.json(await adminBookingService.listBookings(req.query));
}

async function getBooking(req, res) {
  res.json({ data: await adminBookingService.getBookingDetail(req.params.id) });
}

async function updateBookingStatus(req, res) {
  res.json(await adminBookingService.updateStatus(req.params.id, req.body));
}

module.exports = { listBookings, getBooking, updateBookingStatus };
