const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const booleanFromEnv = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().trim().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required').optional(),
    MONGODB_URI_TEST: z.string().trim().optional(),
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters long'),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('30d'),
    COOKIE_NAME: z.string().trim().min(1).default('opspulse_token'),
    COOKIE_MAX_AGE_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(30 * 24 * 60 * 60 * 1000),
    COOKIE_SECURE: booleanFromEnv,
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
    CLIENT_ORIGIN: z
      .string()
      .trim()
      .min(1)
      .default('http://localhost:5173,http://127.0.0.1:5173'),
    RENDER_EXTERNAL_URL: z.string().trim().optional(),
    SERVE_CLIENT: booleanFromEnv,
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
    RATE_LIMIT_MAX_AUTH: z.coerce.number().int().positive().default(20),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'test' && !data.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required outside test mode',
      });
    }

    const effectiveSameSite =
      data.COOKIE_SAME_SITE ?? (data.NODE_ENV === 'production' ? 'none' : 'lax');
    const effectiveSecure =
      data.COOKIE_SECURE ?? data.NODE_ENV === 'production';

    if (effectiveSameSite === 'none' && !effectiveSecure) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is "none"',
      });
    }
  });

function loadEnv(sourceEnv = process.env) {
  const parsed = envSchema.safeParse(sourceEnv);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  const isProduction = data.NODE_ENV === 'production';

  const cookieSameSite =
    data.COOKIE_SAME_SITE ?? (isProduction ? 'none' : 'lax');
  const cookieSecure = data.COOKIE_SECURE ?? isProduction;

  const clientOrigins = data.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const renderExternalOrigin = data.RENDER_EXTERNAL_URL
    ? data.RENDER_EXTERNAL_URL.replace(/\/+$/, '')
    : undefined;

  return {
    ...data,
    COOKIE_SAME_SITE: cookieSameSite,
    COOKIE_SECURE: cookieSecure,
    CLIENT_ORIGINS: clientOrigins,
    RENDER_EXTERNAL_URL: renderExternalOrigin,
  };
}

const env = loadEnv();

module.exports = { env, loadEnv };
