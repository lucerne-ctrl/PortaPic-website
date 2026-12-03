const { badRequest } = require('./httpError');

const URL_RE = /^https?:\/\/\S+$/i;

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isBlank = (value) => value === undefined || value === null || value === '';

function parseInteger(value, field, { min, max, required = false, defaultValue } = {}) {
  if (isBlank(value)) {
    if (required) throw badRequest(`${field} is required`);
    return defaultValue;
  }
  const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(n)) throw badRequest(`${field} must be an integer`);
  if (min !== undefined && n < min) throw badRequest(`${field} must be >= ${min}`);
  if (max !== undefined && n > max) throw badRequest(`${field} must be <= ${max}`);
  return n;
}

function parseId(value, field = 'id') {
  return parseInteger(value, field, { min: 1, required: true });
}

function parseYearMonth(source, { required = true } = {}) {
  const { year, month } = source || {};
  if (isBlank(year) && isBlank(month)) {
    if (required) throw badRequest('year and month are required');
    return null;
  }
  return {
    year: parseInteger(year, 'year', { min: 2000, max: 2100, required: true }),
    month: parseInteger(month, 'month', { min: 1, max: 12, required: true }),
  };
}

function parseEnum(value, field, allowed, { required = false, defaultValue } = {}) {
  if (isBlank(value)) {
    if (required) throw badRequest(`${field} is required`);
    return defaultValue;
  }
  if (!allowed.includes(value)) {
    throw badRequest(`${field} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

/**
 * Collects multiple field errors and throws a single 400 with `details`.
 */
function createValidator() {
  const errors = [];

  const add = (field, message) => errors.push({ field, message });

  return {
    errors,
    add,

    requiredString(value, field, { max = 255 } = {}) {
      if (typeof value !== 'string' || !value.trim()) {
        add(field, `${field} is required`);
        return undefined;
      }
      const v = value.trim();
      if (v.length > max) {
        add(field, `${field} must be at most ${max} characters`);
        return undefined;
      }
      return v;
    },

    optionalString(value, field, { max = 255 } = {}) {
      if (isBlank(value)) return null;
      if (typeof value !== 'string') {
        add(field, `${field} must be a string`);
        return null;
      }
      const v = value.trim();
      if (!v) return null;
      if (v.length > max) {
        add(field, `${field} must be at most ${max} characters`);
        return null;
      }
      return v;
    },

    optionalNumber(value, field, { min, max, integer = false } = {}) {
      if (isBlank(value)) return null;
      const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
      if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) {
        add(field, `${field} must be ${integer ? 'an integer' : 'a number'}`);
        return null;
      }
      if (min !== undefined && n < min) {
        add(field, `${field} must be >= ${min}`);
        return null;
      }
      if (max !== undefined && n > max) {
        add(field, `${field} must be <= ${max}`);
        return null;
      }
      return n;
    },

    oneOf(value, field, allowed, { required = true, defaultValue } = {}) {
      if (isBlank(value)) {
        if (required) add(field, `${field} is required`);
        return defaultValue;
      }
      if (!allowed.includes(value)) {
        add(field, `${field} must be one of: ${allowed.join(', ')}`);
        return defaultValue;
      }
      return value;
    },

    optionalStringArray(value, field, { maxItems = 20, maxLength = 2000, urls = false } = {}) {
      if (isBlank(value)) return [];
      let list = value;
      if (typeof list === 'string') list = list.split(',');
      if (!Array.isArray(list)) {
        add(field, `${field} must be an array of strings`);
        return [];
      }
      if (list.some((item) => typeof item !== 'string')) {
        add(field, `${field} must contain only strings`);
        return [];
      }
      const cleaned = list.map((item) => item.trim()).filter(Boolean);
      if (cleaned.length > maxItems) {
        add(field, `${field} must have at most ${maxItems} items`);
        return [];
      }
      if (cleaned.some((item) => item.length > maxLength)) {
        add(field, `${field} items must be at most ${maxLength} characters`);
        return [];
      }
      if (urls && cleaned.some((item) => !URL_RE.test(item))) {
        add(field, `${field} must contain valid http(s) URLs`);
        return [];
      }
      return cleaned;
    },

    assert(message = 'Validation failed') {
      if (errors.length) throw badRequest(message, errors);
    },
  };
}

module.exports = {
  isPlainObject,
  isBlank,
  parseInteger,
  parseId,
  parseYearMonth,
  parseEnum,
  createValidator,
};
