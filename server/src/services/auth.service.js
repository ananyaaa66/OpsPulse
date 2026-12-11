const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { User } = require('../models/User');
const { ConflictError, UnauthorizedError } = require('../utils/errors');

/**
 * Formats a User document into a safe public DTO without sensitive fields.
 */
function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Signs a short/medium-lived JWT identifying the user via `sub`.
 */
function signAuthToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

/**
 * Registers a new user account, hashes the password, and issues an auth token.
 */
async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.exists({ email: normalizedEmail });
  if (existingUser) {
    throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }
    throw err;
  }

  const token = signAuthToken(user._id);

  return {
    user: formatUser(user),
    token,
  };
}

/**
 * Authenticates an existing user with email + password and issues an auth token.
 */
async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken(user._id);

  return {
    user: formatUser(user),
    token,
  };
}

module.exports = {
  formatUser,
  signAuthToken,
  registerUser,
  loginUser,
};
