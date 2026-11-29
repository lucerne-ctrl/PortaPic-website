const blockedDateRepository = require('../repositories/blockedDateRepository');
const calendarRepository = require('../repositories/calendarRepository');
const { withTransaction } = require('../utils/transaction');
const { badRequest, notFound, conflict } = require('../utils/httpError');
const { parseId, parseYearMonth, createValidator, isPlainObject } = require('../utils/validators');
const { isValidDateString, monthRange, todayInBusinessTz } = require('../utils/dates');
const { MAX_SLOTS_PER_DAY } = require('../config/constants');

// With year+month: that month. Otherwise: upcoming blocked dates from today.
async function listBlockedDates(query = {}) {
  const ym = parseYearMonth(query, { required: false });
  if (ym) {
    const { start, end } = monthRange(ym.year, ym.month);
    return blockedDateRepository.listBetween(start, end);
  }
  return blockedDateRepository.listFrom(todayInBusinessTz());
}

async function createBlockedDate(body) {
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();
  if (!isValidDateString(payload.blocked_date)) v.add('blocked_date', 'blocked_date is required (YYYY-MM-DD)');
  const reason = v.optionalString(payload.reason, 'reason', { max: 255 });
  const blockedSlots =
    v.optionalNumber(payload.blocked_slots, 'blocked_slots', { min: 1, max: MAX_SLOTS_PER_DAY, integer: true }) ??
    MAX_SLOTS_PER_DAY;
  v.assert('Invalid blocked date payload');

  const date = payload.blocked_date;

  return withTransaction(async (db) => {
    await calendarRepository.lockDate(date, db);
    const nonCancelledEvents = await calendarRepository.countNonCancelledEventsForDate(date, db);

    if (nonCancelledEvents + blockedSlots > MAX_SLOTS_PER_DAY) {
      throw conflict(
        'Cannot block this date: existing non-cancelled events plus blocked_slots would exceed 2 slots.',
        {
          date,
          existing_events: nonCancelledEvents,
          requested_blocked_slots: blockedSlots,
          max_slots_per_day: MAX_SLOTS_PER_DAY,
        }
      );
    }

    const row = await blockedDateRepository.upsert({ blocked_date: date, reason, blocked_slots: blockedSlots }, db);
    const { inserted, ...blockedDate } = row;
    return { created: inserted, blocked_date: blockedDate, existing_events_on_date: nonCancelledEvents };
  });
}

async function deleteBlockedDate(idOrDateParam) {
  let deleted;
  if (isValidDateString(idOrDateParam)) {
    deleted = await blockedDateRepository.deleteByDate(idOrDateParam);
  } else {
    const id = parseId(idOrDateParam, 'id');
    deleted = await blockedDateRepository.deleteById(id);
  }
  if (!deleted) throw notFound('Blocked date not found');
  return deleted;
}

module.exports = { listBlockedDates, createBlockedDate, deleteBlockedDate };
