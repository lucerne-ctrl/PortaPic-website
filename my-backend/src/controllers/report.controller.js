const reportService = require('../services/reportService');
const { parseYearMonth } = require('../utils/validators');

async function getSummary(req, res) {
  res.json(await reportService.getMonthlySummary(parseYearMonth(req.query)));
}

module.exports = { getSummary };
