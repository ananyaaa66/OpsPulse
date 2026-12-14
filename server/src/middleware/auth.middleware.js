const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { User } = require('../models/User');
const { formatUser } = require('../services/auth.service');
const { UnauthorizedError } = require('../utils/errors');

/**
 * Verifies the HTTP-only JWT cookie and attaches the authenticated user to req.user.
 */
async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];

    if (!token) {
      return next(new UnauthorizedError('Authentication required', 'AUTH_REQUIRED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch (err) {
      if (err && err.name === 'TokenExpiredError') {
        return next(
          new UnauthorizedError('Authentication token has expired', 'TOKEN_EXPIRED')
        );
      }
      return next(new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN'));
    }

    if (!decoded || !decoded.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
      return next(new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN'));
    }

    const user = await User.findById(decoded.sub)
      .select('name email createdAt updatedAt')
      .lean();
    if (!user) {
      return next(new UnauthorizedError('Authentication required', 'UNAUTHORIZED'));
    }

    req.user = formatUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireAuth };
