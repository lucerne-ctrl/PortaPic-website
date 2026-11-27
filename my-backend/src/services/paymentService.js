const eventRepository = require('../repositories/eventRepository');
const rentalBookingRepository = require('../repositories/rentalBookingRepository');
const paymentRepository = require('../repositories/paymentRepository');
const pricingService = require('./pricingService');
const { withTransaction } = require('../utils/transaction');
const { badRequest, notFound } = require('../utils/httpError');
const { parseId, createValidator, isPlainObject, isBlank } = require('../utils/validators');
const { PAYMENT_TYPES, PAYMENT_STATUSES } = require('../config/constants');

function validatePaymentPayload(body) {
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();

  const amount = v.optionalNumber(payload.amount, 'amount', { min: 1, integer: true });
  if (amount === null) v.add('amount', 'amount is required and must be a positive integer (IDR)');

  let paymentDate = null;
  if (!isBlank(payload.payment_date)) {
    if (typeof payload.payment_date !== 'string' || Number.isNaN(Date.parse(payload.payment_date))) {
      v.add('payment_date', 'payment_date must be an ISO 8601 date/time');
    } else {
      paymentDate = payload.payment_date;
    }
  }

  const payment = {
    amount,
    payment_type: v.oneOf(payload.payment_type, 'payment_type', PAYMENT_TYPES),
    // Admin-recorded payments are treated as verified unless stated otherwise
    payment_status: v.oneOf(payload.payment_status, 'payment_status', PAYMENT_STATUSES, {
      required: false,
      defaultValue: 'verified',
    }),
    payment_method: v.optionalString(payload.payment_method, 'payment_method', { max: 50 }),
    proof_image_url: v.optionalString(payload.proof_image_url, 'proof_image_url', { max: 2000 }),
    notes: v.optionalString(payload.notes, 'notes', { max: 2000 }),
    payment_date: paymentDate,
  };

  v.assert('Invalid payment payload');
  return payment;
}

async function recordPayment(eventIdParam, body) {
  const eventId = parseId(eventIdParam);
  const payment = validatePaymentPayload(body);

  return withTransaction(async (db) => {
    const rental = await rentalBookingRepository.findByEventIdForUpdate(eventId, db);
    if (!rental) {
      const event = await eventRepository.existsById(eventId, db);
      if (!event) throw notFound('Booking not found');
      throw badRequest('Payments can only be recorded for rental bookings');
    }

    const created = await paymentRepository.create({ ...payment, rental_booking_id: rental.id }, db);
    const verifiedTotal = await paymentRepository.sumVerifiedByRentalBooking(rental.id, db);

    const newStatus = pricingService.derivePaymentStatus({
      verifiedTotal,
      totalAmount: Number(rental.total_amount),
      depositRequired: Number(rental.deposit_required),
      currentStatus: rental.payment_status,
    });
    if (newStatus !== rental.payment_status) {
      await rentalBookingRepository.updatePaymentStatus(rental.id, newStatus, db);
    }

    return {
      payment: created,
      rental_booking: {
        id: rental.id,
        total_amount: rental.total_amount,
        deposit_required: rental.deposit_required,
        verified_paid: verifiedTotal,
        outstanding_amount: Math.max(0, Number(rental.total_amount) - verifiedTotal),
        previous_payment_status: rental.payment_status,
        payment_status: newStatus,
      },
    };
  });
}

module.exports = { recordPayment };
