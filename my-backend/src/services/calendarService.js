const calendarRepository = require('../repositories/calendarRepository');
const { MAX_SLOTS_PER_DAY } = require('../config/constants');
const { monthRange } = require('../utils/dates');

function toAvailability(usedSlotsRaw) {
  const usedSlots = Math.min(usedSlotsRaw, MAX_SLOTS_PER_DAY);
  let status = 'available';
  if (usedSlots >= MAX_SLOTS_PER_DAY) status = 'booked';
  else if (usedSlots === 1) status = 'limited';
  return {
    used_slots: usedSlots,
    remaining_slots: Math.max(0, MAX_SLOTS_PER_DAY - usedSlots),
    status,
  };
}

/**
 * Returns only dates that have at least one occupied slot.
 * Dates not listed are fully available (remaining_slots = MAX_SLOTS_PER_DAY).
 */
async function getMonthAvailability({ year, month }) {
  const { start, end } = monthRange(year, month);
  const rows = await calendarRepository.getMonthOccupancy(start, end);

  const dates = rows
    .map((row) => ({ date: row.date, ...toAvailability(row.event_slots + row.blocked_slots) }))
    .filter((d) => d.used_slots > 0);

  return { year, month, max_slots_per_day: MAX_SLOTS_PER_DAY, dates };
}

module.exports = { getMonthAvailability, toAvailability };
