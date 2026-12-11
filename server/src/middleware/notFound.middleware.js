const { NotFoundError } = require('../utils/errors');

/**
 * Handles requests that do not match any registered route.
 */
function notFoundMiddleware(req, res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
}

module.exports = { notFoundMiddleware };
