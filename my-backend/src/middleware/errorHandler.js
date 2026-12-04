const { HttpError } = require('../utils/httpError');

// PostgreSQL error codes -> HTTP responses (never leak raw SQL errors)
const PG_ERROR_MAP = {
  23505: [409, 'Duplicate value violates a unique constraint'],
  23503: [409, 'Related record does not exist or is still referenced'],
  23514: [400, 'Value violates a data constraint'],
  23502: [400, 'A required value is missing'],
  '22P02': [400, 'Invalid input value'],
  22001: [400, 'Value is too long'],
  22003: [400, 'Numeric value out of range'],
  22007: [400, 'Invalid date/time format'],
  22008: [400, 'Date/time value out of range'],
};

function notFoundHandler(req, res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let message = 'Internal server error';
  let details;

  if (err instanceof HttpError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err && err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON request body';
  } else if (err && err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body too large';
  } else if (err && err.code && PG_ERROR_MAP[err.code]) {
    [status, message] = PG_ERROR_MAP[err.code];
    if (err.constraint) details = { constraint: err.constraint };
  } else if (err) {
    status = err.status || err.statusCode || 500;
    message = err.message || 'Upload failed';
  }

  if (status >= 500) {
    console.error(`API error (${req.method} ${req.originalUrl}):`, err);
    message = 'Terjadi kesalahan pada server.';
    details = undefined;
  }

  const body = { status: 'error', error: message, message };
  if (details !== undefined) body.details = details;
  return res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
