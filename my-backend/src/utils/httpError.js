class HttpError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

module.exports = {
  HttpError,
  badRequest: (message, details) => new HttpError(400, message, details),
  unauthorized: (message = 'Unauthorized', details) => new HttpError(401, message, details),
  notFound: (message = 'Not found', details) => new HttpError(404, message, details),
  conflict: (message, details) => new HttpError(409, message, details),
  serviceUnavailable: (message, details) => new HttpError(503, message, details),
};
