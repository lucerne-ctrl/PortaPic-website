const reportRepository = require('../repositories/reportRepository');
const { monthRange } = require('../utils/dates');

async function getMonthlySummary({ year, month }) {
  const { start, end, lastDay } = monthRange(year, month);
  const row = await reportRepository.getMonthlySummary(start, end);

  const rental = row.rental;
  const ps = row.profit_sharing;
  const expensesTotal = Number(row.expenses_total);

  const profitSharingNet = ps.gross_sales - ps.organizer_share_payout + ps.transport_fees;
  const netRevenue = rental.revenue + profitSharingNet - expensesTotal;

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
      revenue: rental.revenue,
      pending_pipeline: rental.pending_pipeline,
      verified_payments_received: Number(row.rental_payments_verified),
    },
    profit_sharing: {
      gross_sales: ps.gross_sales,
      total_sessions: ps.total_sessions,
      organizer_share_payout: ps.organizer_share_payout,
      transport_fees: ps.transport_fees,
      net_after_share: profitSharingNet,
    },
    expenses: {
      total: expensesTotal,
      by_category: row.expenses_by_category || {},
    },
    net_revenue: netRevenue,
    definitions: {
      period_basis: 'Bookings, revenue and expenses are attributed by event_date within the month.',
      rental_revenue: 'Sum of rental total_amount for confirmed + completed events.',
      rental_pending_pipeline: 'Sum of rental total_amount for pending events (not yet counted as revenue).',
      profit_sharing_gross_sales: 'Sum of sales_transactions.gross_amount for non-cancelled profit-sharing events.',
      organizer_share_payout: 'gross_sales x share_percentage per agreement.',
      net_revenue: 'rental.revenue + (ps.gross_sales - ps.organizer_share_payout + ps.transport_fees) - expenses.total',
    },
  };
}

module.exports = { getMonthlySummary };
