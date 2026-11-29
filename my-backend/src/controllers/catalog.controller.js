const catalogService = require('../services/catalogService');

async function listPackages(req, res) {
  res.json({ data: await catalogService.listActivePackages() });
}

async function createPackage(req, res) {
  res.status(201).json({ data: await catalogService.createPackage(req.body) });
}

async function updatePackage(req, res) {
  res.json({ data: await catalogService.updatePackage(req.params.id, req.body) });
}

async function listFrameTemplates(req, res) {
  res.json({ data: await catalogService.listActiveFrameTemplates() });
}

async function createFrameTemplate(req, res) {
  res.status(201).json({ data: await catalogService.createFrameTemplate(req.body) });
}

async function updateFrameTemplate(req, res) {
  res.json({ data: await catalogService.updateFrameTemplate(req.params.id, req.body) });
}

module.exports = {
  listPackages,
  createPackage,
  updatePackage,
  listFrameTemplates,
  createFrameTemplate,
  updateFrameTemplate,
};
