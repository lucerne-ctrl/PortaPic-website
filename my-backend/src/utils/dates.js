const { BUSINESS_TIMEZONE } = require('../config/constants');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const pad2 = (n) => String(n).padStart(2, '0');

function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimeString(value) {
  return typeof value === 'string' && TIME_RE.test(value);
}

// 'HH:MM' -> 'HH:MM:SS'
function normalizeTime(value) {
  return value.length === 5 ? `${value}:00` : value;
}

// Pure calendar arithmetic on 'YYYY-MM-DD' strings (timezone independent)
function addDays(dateString, days) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Today's date in the business timezone, as 'YYYY-MM-DD'
function todayInBusinessTz() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

// Returns [start, endExclusive) for a calendar month
function monthRange(year, month) {
  const start = `${year}-${pad2(month)}-01`;
  const end = month === 12 ? `${year + 1}-01-01` : `${year}-${pad2(month + 1)}-01`;
  return { start, end, lastDay: addDays(end, -1) };
}

function yearRange(year) {
  return { start: `${year}-01-01`, end: `${year + 1}-01-01` };
}

module.exports = {
  isValidDateString,
  isValidTimeString,
  normalizeTime,
  addDays,
  todayInBusinessTz,
  monthRange,
  yearRange,
};
