const { loadEnv } = require('../../src/config/env');
const { getAuthCookieOptions } = require('../../src/utils/cookies');

describe('Environment & Auth Cookie Configuration', () => {
  const validJwt = 'a_test_secret_that_is_at_least_32_characters_long';

  it('uses secure=false and sameSite=lax in development by default', () => {
    const devEnv = loadEnv({
      NODE_ENV: 'development',
      MONGODB_URI: 'mongodb://localhost:27017/opspulse',
      JWT_SECRET: validJwt,
    });

    expect(devEnv.COOKIE_SECURE).toBe(false);
    expect(devEnv.COOKIE_SAME_SITE).toBe('lax');
  });

  it('uses secure=true and sameSite=none in production by default', () => {
    const prodEnv = loadEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/opspulse',
      JWT_SECRET: validJwt,
    });

    expect(prodEnv.COOKIE_SECURE).toBe(true);
    expect(prodEnv.COOKIE_SAME_SITE).toBe('none');
  });

  it('rejects insecure sameSite=none configuration', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/opspulse',
        JWT_SECRET: validJwt,
        COOKIE_SAME_SITE: 'none',
        COOKIE_SECURE: 'false',
      })
    ).toThrow(/COOKIE_SECURE must be true/);
  });

  it('returns httpOnly cookie options from cookies utility', () => {
    const opts = getAuthCookieOptions();

    expect(opts.httpOnly).toBe(true);
    expect(opts.path).toBe('/');
    expect(typeof opts.maxAge).toBe('number');
  });

  it('defaults JWT_EXPIRES_IN to 30d and COOKIE_MAX_AGE_MS to 30 days', () => {
    const defaultEnv = loadEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://cluster.mongodb.net/opspulse',
      JWT_SECRET: validJwt,
    });

    expect(defaultEnv.JWT_EXPIRES_IN).toBe('30d');
    expect(defaultEnv.COOKIE_MAX_AGE_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });
});
