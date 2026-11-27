const adminBookingService = require('../services/adminBookingService');
const paymentService = require('../services/paymentService');

async function listBookings(req, res) {
  res.json(await adminBookingService.listBookings(req.query));
}

async function getBooking(req, res) {
  res.json({ data: await adminBookingService.getBookingDetail(req.params.id) });
}

async function updateBookingStatus(req, res) {
  res.json(await adminBookingService.updateStatus(req.params.id, req.body));
}

async function recordPayment(req, res) {
  res.status(201).json(await paymentService.recordPayment(req.params.id, req.body));
}

module.exports = { listBookings, getBooking, updateBookingStatus, recordPayment };
