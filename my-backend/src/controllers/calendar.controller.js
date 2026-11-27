const calendarService = require('../services/calendarService');
const { parseYearMonth } = require('../utils/validators');

async function getCalendar(req, res) {
  const { year, month } = parseYearMonth(req.query);
  res.json(await calendarService.getMonthAvailability({ year, month }));
}

module.exports = { getCalendar };
