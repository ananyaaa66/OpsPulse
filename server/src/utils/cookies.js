const { env } = require('../config/env');

/**
 * Returns shared cookie flags configured for local dev or production deployment.
 */
function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: env.COOKIE_MAX_AGE_MS,
  };
}

/**
 * Sets the HTTP-only JWT authentication cookie on the response.
 */
function setAuthCookie(res, token) {
  res.cookie(env.COOKIE_NAME, token, getAuthCookieOptions());
}

/**
 * Clears the HTTP-only JWT authentication cookie using matching flags.
 */
function clearAuthCookie(res) {
  const { maxAge, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(env.COOKIE_NAME, clearOptions);
}

module.exports = {
  getAuthCookieOptions,
  setAuthCookie,
  clearAuthCookie,
};
