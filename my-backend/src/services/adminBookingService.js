const eventRepository = require('../repositories/eventRepository');
const calendarRepository = require('../repositories/calendarRepository');
const rentalBookingRepository = require('../repositories/rentalBookingRepository');
const customFrameRepository = require('../repositories/customFrameRepository');
const { withTransaction } = require('../utils/transaction');
const { badRequest, notFound, conflict } = require('../utils/httpError');
const { parseId, parseInteger, parseEnum, isPlainObject, isBlank } = require('../utils/validators');
const {
  isValidDateString,
  addDays,
  monthRange,
  yearRange,
  todayInBusinessTz,
} = require('../utils/dates');
const {
  EVENT_STATUSES,
  BUSINESS_MODELS,
  ACTIVE_EVENT_STATUSES,
  MAX_SLOTS_PER_DAY,
  BALANCE_DUE_DAYS_BEFORE_EVENT,
} = require('../config/constants');

function mapListRow(r) {
  return {
    id: r.id,
    booking_code: r.booking_code,
    business_model: r.business_model,
    event_name: r.event_name,
    event_type: r.event_type,
    event_date: r.event_date,
    start_time: r.start_time,
    end_time: r.end_time,
    location_name: r.location_name,
    distance_km: r.distance_km,
    estimated_guests: r.estimated_guests,
    status: r.status,
    created_at: r.created_at,
    client: {
      id: r.client_id,
      client_type: r.client_type,
      full_name: r.client_name,
      organization_name: r.organization_name,
      whatsapp_number: r.whatsapp_number,
      email: r.client_email,
    },
    rental: r.rental_booking_id
      ? {
          id: r.rental_booking_id,
          package_id: r.package_id,
          package_name: r.package_name,
          total_amount: r.total_amount,
          deposit_required: r.deposit_required,
          balance_due_date: r.balance_due_date,
          payment_status: r.payment_status,
        }
      : null,
    profit_sharing: r.profit_sharing_id
      ? {
          id: r.profit_sharing_id,
          session_price: r.session_price,
          share_percentage: r.share_percentage,
          min_session_threshold: r.min_session_threshold,
          transport_fee: r.ps_transport_fee,
          mou_status: r.mou_status,
          settlement_status: r.settlement_status,
        }
      : null,
    custom_frame: r.custom_frame_id
      ? {
          id: r.custom_frame_id,
          frame_theme: r.frame_theme,
          print_size: r.custom_frame_print_size,
          design_status: r.custom_frame_status,
        }
      : null,
  };
}

function parseListFilters(query = {}) {
  const status = parseEnum(query.status, 'status', EVENT_STATUSES);
  const businessModel = parseEnum(query.business_model, 'business_model', BUSINESS_MODELS);
  const year = parseInteger(query.year, 'year', { min: 2000, max: 2100 });
  const month = parseInteger(query.month, 'month', { min: 1, max: 12 });
  if (month !== undefined && year === undefined) throw badRequest('year is required when month is provided');

  let range = {};
  if (year !== undefined) range = month !== undefined ? monthRange(year, month) : yearRange(year);

  return {
    status,
    businessModel,
    startDate: range.start,
    endDate: range.end,
    limit: parseInteger(query.limit, 'limit', { min: 1, max: 200, defaultValue: 50 }),
    offset: parseInteger(query.offset, 'offset', { min: 0, defaultValue: 0 }),
  };
}

async function listBookings(query) {
  const filters = parseListFilters(query);
  const rows = await eventRepository.list(filters);
  return {
    data: rows.map(mapListRow),
    pagination: {
      total: rows.length ? rows[0].total_count : 0,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

async function getBookingDetail(idParam) {
  const id = parseId(idParam);
  const detail = await eventRepository.findDetailById(id);
  if (!detail) throw notFound('Booking not found');

  if (detail.rental) {
    const verifiedPaid = detail.payments
      .filter((p) => p.payment_status === 'verified')
      .reduce((sum, p) => sum + Number(p.amount), 0);
    detail.rental.verified_paid = verifiedPaid;
    detail.rental.outstanding_amount = Math.max(0, Number(detail.rental.total_amount) - verifiedPaid);
  }
  return detail;
}

async function updateStatus(idParam, body) {
  const id = parseId(idParam);
  const payload = isPlainObject(body) ? body : {};
  const status = parseEnum(payload.status, 'status', EVENT_STATUSES, { required: true });

  let requestedDate = null;
  if (!isBlank(payload.event_date)) {
    if (!isValidDateString(payload.event_date)) throw badRequest('event_date must be YYYY-MM-DD');
    requestedDate = payload.event_date;
  }

  return withTransaction(async (db) => {
    const event = await eventRepository.findByIdForUpdate(id, db);
    if (!event) throw notFound('Booking not found');

    const newDate = requestedDate || event.event_date;
    const dateChanged = newDate !== event.event_date;

    if (dateChanged) {
      if (['completed', 'cancelled'].includes(status)) {
        throw badRequest(`event_date cannot be changed when status is '${status}'`);
      }
      if (newDate < todayInBusinessTz()) throw badRequest('event_date cannot be in the past');
    }

    // Re-check capacity when moving to a new date, or when re-activating an inactive booking.
    const becomesActive = ACTIVE_EVENT_STATUSES.includes(status) && !ACTIVE_EVENT_STATUSES.includes(event.status);
    let slotInfo = null;
    if (dateChanged || becomesActive) {
      await calendarRepository.lockDate(newDate, db);
      const usage = await calendarRepository.getUsedSlotsForDate(newDate, { excludeEventId: id }, db);
      if (usage.usedSlots >= MAX_SLOTS_PER_DAY) {
        throw conflict('Tanggal tujuan sudah penuh (2 slot terpakai).', {
          date: newDate,
          used_slots: Math.min(usage.usedSlots, MAX_SLOTS_PER_DAY),
          remaining_slots: 0,
        });
      }
      slotInfo = { date: newDate, remaining_slots_after_update: MAX_SLOTS_PER_DAY - usage.usedSlots - 1 };
    }

    const updated = await eventRepository.updateStatusAndDate(id, status, newDate, db);

    let balanceDueDate;
    if (dateChanged && event.business_model === 'rental') {
      const rental = await rentalBookingRepository.updateBalanceDueDateByEventId(
        id,
        addDays(newDate, -BALANCE_DUE_DAYS_BEFORE_EVENT),
        db
      );
      balanceDueDate = rental ? rental.balance_due_date : undefined;
    }

    return {
      booking: updated,
      previous: { status: event.status, event_date: event.event_date },
      ...(balanceDueDate ? { rental: { balance_due_date: balanceDueDate } } : {}),
      ...(slotInfo ? { availability: slotInfo } : {}),
    };
  });
}

// ---- Read-only helpers used by the AI assistant ----

async function getBookingsSummary({ status, business_model: businessModel, limit } = {}) {
  const filters = {
    status: parseEnum(status || undefined, 'status', EVENT_STATUSES),
    businessModel: parseEnum(businessModel || undefined, 'business_model', BUSINESS_MODELS),
    limit: Math.min(Math.max(parseInteger(limit, 'limit', { defaultValue: 10 }) || 10, 1), 50),
    offset: 0,
  };
  const [counts, rows] = await Promise.all([
    eventRepository.countByStatus({ businessModel: filters.businessModel }),
    eventRepository.list(filters),
  ]);
  return {
    filters: { status: filters.status || null, business_model: filters.businessModel || null },
    counts_by_status: Object.fromEntries(counts.map((c) => [c.status, c.count])),
    total_matching: rows.length ? rows[0].total_count : 0,
    bookings: rows.map((r) => ({
      booking_code: r.booking_code,
      event_name: r.event_name,
      event_date: r.event_date,
      start_time: r.start_time,
      end_time: r.end_time,
      location_name: r.location_name,
      business_model: r.business_model,
      status: r.status,
      client_name: r.client_name,
      package_name: r.package_name,
      total_amount: r.total_amount,
      payment_status: r.payment_status,
      custom_frame_status: r.custom_frame_status,
    })),
  };
}

const getUnpaidRentalBookings = () => rentalBookingRepository.findUnpaid();
const getCustomFrameQueue = () => customFrameRepository.findOpenQueue(todayInBusinessTz());

module.exports = {
  listBookings,
  getBookingDetail,
  updateStatus,
  getBookingsSummary,
  getUnpaidRentalBookings,
  getCustomFrameQueue,
};
