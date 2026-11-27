const catalogService = require('../services/catalogService');

async function listPackages(req, res) {
  res.json({ data: await catalogService.listActivePackages() });
}

async function listFrameTemplates(req, res) {
  res.json({ data: await catalogService.listActiveFrameTemplates() });
}

module.exports = { listPackages, listFrameTemplates };
