const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');
const { TooManyRequestsError } = require('../utils/errors');

/**
 * Creates a rate limiter for sensitive authentication endpoints.
 */
function createAuthRateLimiter(overrides = {}) {
  return rateLimit({
    windowMs: overrides.windowMs ?? env.RATE_LIMIT_WINDOW_MS,
    max: overrides.max ?? env.RATE_LIMIT_MAX_AUTH,
    standardHeaders: true,
    legacyHeaders: false,
    handler(_req, _res, next) {
      next(
        new TooManyRequestsError(
          'Too many authentication attempts. Please try again later.',
          'RATE_LIMITED'
        )
      );
    },
  });
}

const authRateLimiter = createAuthRateLimiter();

module.exports = {
  createAuthRateLimiter,
  authRateLimiter,
};
