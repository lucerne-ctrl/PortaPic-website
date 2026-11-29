const packageRepository = require('../repositories/packageRepository');
const frameTemplateRepository = require('../repositories/frameTemplateRepository');
const { badRequest, notFound } = require('../utils/httpError');
const { parseId, createValidator, isPlainObject } = require('../utils/validators');

const PRICING_TYPES = ['unlimited', 'quota', 'custom'];
const FRAME_PRINT_SIZES = ['2R', '4R'];

const listActivePackages = () => packageRepository.findActive();
const listActiveFrameTemplates = () => frameTemplateRepository.findActive();

async function createPackage(body) {
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();

  const package_name = v.requiredString(payload.package_name, 'package_name', { max: 255 });
  const pricing_type = v.oneOf(payload.pricing_type, 'pricing_type', PRICING_TYPES);
  const base_price = v.optionalNumber(payload.base_price, 'base_price', { min: 0, integer: true });
  if (base_price === null) v.add('base_price', 'base_price is required and must be >= 0');
  const duration_hours = v.optionalNumber(payload.duration_hours, 'duration_hours', { min: 1, integer: true });
  const print_quota_sheets = v.optionalNumber(payload.print_quota_sheets, 'print_quota_sheets', {
    min: 1,
    integer: true,
  });
  const extra_hour_rate =
    v.optionalNumber(payload.extra_hour_rate, 'extra_hour_rate', { min: 0, integer: true }) ?? 350000;
  const description = v.optionalString(payload.description, 'description', { max: 5000 });
  let is_active = true;
  if (payload.is_active !== undefined) {
    if (typeof payload.is_active !== 'boolean') v.add('is_active', 'is_active must be a boolean');
    else is_active = payload.is_active;
  }

  v.assert('Invalid package payload');
  return packageRepository.create({
    package_name,
    pricing_type,
    base_price,
    duration_hours,
    print_quota_sheets,
    extra_hour_rate,
    description,
    is_active,
  });
}

async function updatePackage(idParam, body) {
  const id = parseId(idParam);
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();
  const fields = {};

  if (payload.package_name !== undefined) {
    fields.package_name = v.requiredString(payload.package_name, 'package_name', { max: 255 });
  }
  if (payload.pricing_type !== undefined) {
    fields.pricing_type = v.oneOf(payload.pricing_type, 'pricing_type', PRICING_TYPES);
  }
  if (payload.base_price !== undefined) {
    const n = v.optionalNumber(payload.base_price, 'base_price', { min: 0, integer: true });
    if (n === null) v.add('base_price', 'base_price must be an integer >= 0');
    else fields.base_price = n;
  }
  if (payload.duration_hours !== undefined) {
    fields.duration_hours = v.optionalNumber(payload.duration_hours, 'duration_hours', { min: 1, integer: true });
  }
  if (payload.print_quota_sheets !== undefined) {
    fields.print_quota_sheets = v.optionalNumber(payload.print_quota_sheets, 'print_quota_sheets', {
      min: 1,
      integer: true,
    });
  }
  if (payload.extra_hour_rate !== undefined) {
    const n = v.optionalNumber(payload.extra_hour_rate, 'extra_hour_rate', { min: 0, integer: true });
    if (n === null) v.add('extra_hour_rate', 'extra_hour_rate must be an integer >= 0');
    else fields.extra_hour_rate = n;
  }
  if (payload.description !== undefined) {
    fields.description = v.optionalString(payload.description, 'description', { max: 5000 });
  }
  if (payload.is_active !== undefined) {
    if (typeof payload.is_active !== 'boolean') v.add('is_active', 'is_active must be a boolean');
    else fields.is_active = payload.is_active;
  }

  v.assert('Invalid package update payload');
  if (!Object.keys(fields).length) throw badRequest('At least one field must be provided to update');

  const updated = await packageRepository.updateById(id, fields);
  if (!updated) throw notFound('Package not found');
  return updated;
}

async function createFrameTemplate(body) {
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();

  const template_code = v.requiredString(payload.template_code, 'template_code', { max: 100 });
  const template_name = v.requiredString(payload.template_name, 'template_name', { max: 255 });
  const print_size = v.oneOf(payload.print_size, 'print_size', FRAME_PRINT_SIZES);
  const grid_count = v.optionalNumber(payload.grid_count, 'grid_count', { min: 1, max: 4, integer: true });
  if (grid_count === null) v.add('grid_count', 'grid_count is required and must be 1-4');
  const preview_image_url = v.requiredString(payload.preview_image_url, 'preview_image_url', { max: 2000 });
  let is_active = true;
  if (payload.is_active !== undefined) {
    if (typeof payload.is_active !== 'boolean') v.add('is_active', 'is_active must be a boolean');
    else is_active = payload.is_active;
  }

  v.assert('Invalid frame template payload');
  return frameTemplateRepository.create({
    template_code,
    template_name,
    print_size,
    grid_count,
    preview_image_url,
    is_active,
  });
}

async function updateFrameTemplate(idParam, body) {
  const id = parseId(idParam);
  const payload = isPlainObject(body) ? body : {};
  const v = createValidator();
  const fields = {};

  if (payload.template_code !== undefined) {
    fields.template_code = v.requiredString(payload.template_code, 'template_code', { max: 100 });
  }
  if (payload.template_name !== undefined) {
    fields.template_name = v.requiredString(payload.template_name, 'template_name', { max: 255 });
  }
  if (payload.print_size !== undefined) {
    fields.print_size = v.oneOf(payload.print_size, 'print_size', FRAME_PRINT_SIZES);
  }
  if (payload.grid_count !== undefined) {
    const n = v.optionalNumber(payload.grid_count, 'grid_count', { min: 1, max: 4, integer: true });
    if (n === null) v.add('grid_count', 'grid_count must be an integer between 1 and 4');
    else fields.grid_count = n;
  }
  if (payload.preview_image_url !== undefined) {
    fields.preview_image_url = v.requiredString(payload.preview_image_url, 'preview_image_url', { max: 2000 });
  }
  if (payload.is_active !== undefined) {
    if (typeof payload.is_active !== 'boolean') v.add('is_active', 'is_active must be a boolean');
    else fields.is_active = payload.is_active;
  }

  v.assert('Invalid frame template update payload');
  if (!Object.keys(fields).length) throw badRequest('At least one field must be provided to update');

  const updated = await frameTemplateRepository.updateById(id, fields);
  if (!updated) throw notFound('Frame template not found');
  return updated;
}

module.exports = {
  listActivePackages,
  listActiveFrameTemplates,
  createPackage,
  updatePackage,
  createFrameTemplate,
  updateFrameTemplate,
};
