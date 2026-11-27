const bookingService = require('../services/bookingService');

async function createBooking(req, res) {
  const result = await bookingService.createBooking(req.body);
  res.status(201).json(result);
}

module.exports = { createBooking };
