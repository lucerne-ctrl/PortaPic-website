const reportRepository = require('../repositories/reportRepository');
const { monthRange } = require('../utils/dates');

async function getMonthlySummary({ year, month }) {
  const { start, end, lastDay } = monthRange(year, month);
  const row = await reportRepository.getMonthlySummary(start, end);

  const rental = row.rental;
  const ps = row.profit_sharing;

  return {
    period: { year, month, start_date: start, end_date: lastDay },
    currency: 'IDR',
    bookings: {
      total: row.bookings.total,
      active: row.bookings.active,
      by_status: {
        pending: row.bookings.pending,
        confirmed: row.bookings.confirmed,
        completed: row.bookings.completed,
        cancelled: row.bookings.cancelled,
        rescheduled: row.bookings.rescheduled,
      },
      by_business_model: {
        rental: row.bookings.rental,
        profit_sharing: row.bookings.profit_sharing,
      },
    },
    rental: {
      total_amount: rental.total_amount,
      deposit_required: rental.deposit_required,
      revenue: rental.revenue,
      pending_pipeline: rental.pending_pipeline,
      by_payment_status: {
        unpaid: rental.unpaid_count,
        deposit_paid: rental.deposit_paid_count,
        fully_paid: rental.fully_paid_count,
      },
    },
    profit_sharing: {
      agreements_count: ps.agreements_count,
      transport_fees: ps.transport_fees,
    },
    total_revenue: rental.revenue + ps.transport_fees,
    definitions: {
      period_basis: 'Bookings and revenue are attributed by event_date within the month.',
      rental_total_amount: 'Sum of rental total_amount for all non-cancelled events.',
      rental_deposit_required: 'Sum of rental deposit_required for all non-cancelled events.',
      rental_revenue: 'Sum of rental total_amount for confirmed + completed events.',
      rental_pending_pipeline: 'Sum of rental total_amount for pending events.',
      total_revenue: 'rental.revenue + profit_sharing.transport_fees',
    },
  };
}

module.exports = { getMonthlySummary };
