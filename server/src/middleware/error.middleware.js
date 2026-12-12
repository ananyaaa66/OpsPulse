const { ZodError } = require('zod');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { AppError } = require('../utils/errors');

/**
 * Maps known operational, validation, and database errors into consistent JSON responses.
 */
function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected internal error occurred';
  let details;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds the maximum allowed size';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body';
  } else if (err && err.name === 'VersionError') {
    statusCode = 409;
    code = 'CONFLICT';
    message = 'Resource was modified concurrently; please refresh and retry';
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier for field "${err.path}"`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = Object.values(err.errors).map((valErr) => ({
      field: valErr.path,
      message: valErr.message,
    }));
  } else if (err && err.code === 11000) {
    statusCode = 409;
    code = 'CONFLICT';
    const duplicateFields = err.keyPattern ? Object.keys(err.keyPattern) : [];
    message = duplicateFields.length
      ? `A record with the same ${duplicateFields.join(', ')} already exists`
      : 'Duplicate resource conflict';
  } else if (err && err.message && err.message.startsWith('CORS blocked')) {
    statusCode = 403;
    code = 'CORS_FORBIDDEN';
    message = err.message;
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[OpsPulse Error]', err);
  }

  const errorPayload = {
    code,
    message,
  };

  if (details !== undefined) {
    errorPayload.details = details;
  }

  if (statusCode >= 500 && env.NODE_ENV === 'development' && err?.stack) {
    errorPayload.stack = err.stack;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}

module.exports = { errorMiddleware };
