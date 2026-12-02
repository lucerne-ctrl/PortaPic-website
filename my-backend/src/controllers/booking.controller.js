const bookingService = require('../services/bookingService');
const directBookingService = require('../services/directBookingService');

async function createBooking(req, res) {
  const isLegacyNestedPayload = Boolean(req.body && req.body.client && req.body.event);
  const result = isLegacyNestedPayload
    ? await bookingService.createBooking(req.body)
    : await directBookingService.createDirectBooking(req.body);
  res.status(201).json(result);
}

module.exports = { createBooking };
