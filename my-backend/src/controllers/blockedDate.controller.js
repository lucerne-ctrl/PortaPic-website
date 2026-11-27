const blockedDateService = require('../services/blockedDateService');

async function listBlockedDates(req, res) {
  res.json({ data: await blockedDateService.listBlockedDates(req.query) });
}

async function createBlockedDate(req, res) {
  const result = await blockedDateService.createBlockedDate(req.body);
  res.status(result.created ? 201 : 200).json(result);
}

async function deleteBlockedDate(req, res) {
  res.json({ deleted: await blockedDateService.deleteBlockedDate(req.params.date) });
}

module.exports = { listBlockedDates, createBlockedDate, deleteBlockedDate };
