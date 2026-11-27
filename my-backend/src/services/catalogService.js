const packageRepository = require('../repositories/packageRepository');
const frameTemplateRepository = require('../repositories/frameTemplateRepository');

const listActivePackages = () => packageRepository.findActive();
const listActiveFrameTemplates = () => frameTemplateRepository.findActive();

module.exports = { listActivePackages, listActiveFrameTemplates };
