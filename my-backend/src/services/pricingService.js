const {
  TRANSPORT,
  DEPOSIT_RATE,
  BALANCE_DUE_DAYS_BEFORE_EVENT,
} = require('../config/constants');
const { addDays } = require('../utils/dates');

// Free within FREE_RADIUS_KM; beyond that, every started km costs RATE_PER_KM.
function calculateTransportFee(distanceKm) {
  const distance = Number(distanceKm) || 0;
  if (distance <= TRANSPORT.FREE_RADIUS_KM) return 0;
  return Math.ceil(distance - TRANSPORT.FREE_RADIUS_KM) * TRANSPORT.RATE_PER_KM;
}

function calculateRentalPricing({ pkg, extraHours = 0, distanceKm = 0, eventDate, discountAmount = 0 }) {
  const packagePrice = Number(pkg.base_price);
  const extraHourRate = Number(pkg.extra_hour_rate);
  const extraHoursFee = extraHours * extraHourRate;
  const transportFee = calculateTransportFee(distanceKm);
  const totalAmount = Math.max(0, packagePrice + extraHoursFee + transportFee - discountAmount);
  const depositRequired = Math.round(totalAmount * DEPOSIT_RATE);

  return {
    package_price: packagePrice,
    extra_hours: extraHours,
    extra_hour_rate: extraHourRate,
    extra_hours_fee: extraHoursFee,
    distance_km: Number(distanceKm) || 0,
    transport_fee: transportFee,
    discount_amount: discountAmount,
    total_amount: totalAmount,
    deposit_required: depositRequired,
    balance_amount: totalAmount - depositRequired,
    balance_due_date: addDays(eventDate, -BALANCE_DUE_DAYS_BEFORE_EVENT),
  };
}

function derivePaymentStatus({ verifiedTotal, totalAmount, depositRequired, currentStatus }) {
  if (currentStatus === 'forfeited') return 'forfeited';
  if (verifiedTotal >= totalAmount) return 'fully_paid';
  if (verifiedTotal >= depositRequired && verifiedTotal > 0) return 'deposit_paid';
  return 'unpaid';
}

module.exports = { calculateTransportFee, calculateRentalPricing, derivePaymentStatus };
