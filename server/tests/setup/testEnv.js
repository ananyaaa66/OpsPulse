process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET ||
  'opspulse-isolated-test-only-jwt-secret-key-at-least-32-chars';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
process.env.COOKIE_NAME = process.env.COOKIE_NAME || 'opspulse_token';
process.env.CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
process.env.BCRYPT_SALT_ROUNDS = process.env.BCRYPT_SALT_ROUNDS || '4';
process.env.RATE_LIMIT_MAX_AUTH = process.env.RATE_LIMIT_MAX_AUTH || '100';
