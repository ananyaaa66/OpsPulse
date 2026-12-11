const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { app, createApp } = require('../../src/app');
const { env } = require('../../src/config/env');
const { User } = require('../../src/models/User');
const { requireAuth } = require('../../src/middleware/auth.middleware');
const { errorMiddleware } = require('../../src/middleware/error.middleware');
const { createAuthRateLimiter } = require('../../src/middleware/rateLimit.middleware');

describe('Authentication API (/api/auth)', () => {
  const validUser = {
    name: 'Ananya Singh',
    email: '  Ananya.Dev@Example.COM  ',
    password: 'StrongPass123',
  };

  describe('POST /api/auth/register', () => {
    it('registers a user, normalizes email, hashes password, and sets HTTP-only cookie', async () => {
      const res = await request(app).post('/api/auth/register').send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        name: 'Ananya Singh',
        email: 'ananya.dev@example.com',
      });
      expect(res.body.data.user.id).toBeDefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.password).toBeUndefined();

      const setCookieHeader = res.headers['set-cookie'];
      expect(setCookieHeader).toBeDefined();
      expect(setCookieHeader[0]).toContain(`${env.COOKIE_NAME}=`);
      expect(setCookieHeader[0]).toContain('HttpOnly');
      expect(setCookieHeader[0]).toContain('SameSite=Lax');

      const savedUser = await User.findOne({ email: 'ananya.dev@example.com' }).select(
        '+passwordHash'
      );
      expect(savedUser).not.toBeNull();
      expect(savedUser.passwordHash).not.toBe(validUser.password);
      expect(savedUser.passwordHash.startsWith('$2')).toBe(true);
    });

    it('rejects duplicate registration case-insensitively with 409', async () => {
      await request(app).post('/api/auth/register').send(validUser);

      const res = await request(app).post('/api/auth/register').send({
        name: 'Duplicate User',
        email: 'ANANYA.DEV@example.com',
        password: 'AnotherPass123',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'EMAIL_EXISTS',
          message: 'An account with this email already exists',
        },
      });
    });

    it('handles concurrent duplicate registrations consistently with 409', async () => {
      const [first, second] = await Promise.all([
        request(app).post('/api/auth/register').send(validUser),
        request(app).post('/api/auth/register').send({
          name: 'Race User',
          email: 'ananya.dev@example.com',
          password: 'AnotherPass123',
        }),
      ]);

      const statuses = [first.status, second.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const conflictRes = first.status === 409 ? first : second;
      expect(conflictRes.body.error.code).toBe('EMAIL_EXISTS');
    });

    it('rejects invalid input and unknown fields with 400 VALIDATION_ERROR', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'weak',
        role: 'admin',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(res.body.error.details)).toBe(true);
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validUser);
    });

    it('logs in with normalized email and returns HTTP-only cookie without passwordHash', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'ananya.dev@EXAMPLE.com',
        password: validUser.password,
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('ananya.dev@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.headers['set-cookie'][0]).toContain(`${env.COOKIE_NAME}=`);
      expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'ananya.dev@example.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
    });

    it('returns identical 401 message for unknown email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'StrongPass123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
    });

    it('returns 400 VALIDATION_ERROR for malformed login payload', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me & requireAuth middleware', () => {
    it('returns current authenticated user when cookie is valid', async () => {
      const agent = request.agent(app);
      await agent.post('/api/auth/register').send(validUser);

      const res = await agent.get('/api/auth/me');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('ananya.dev@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('returns 401 when auth cookie is missing', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    });

    it('returns 401 INVALID_TOKEN when auth cookie is malformed', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.COOKIE_NAME}=not.a.valid.jwt`]);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });

    it('returns 401 TOKEN_EXPIRED when auth token has expired', async () => {
      const regRes = await request(app).post('/api/auth/register').send(validUser);
      const userId = regRes.body.data.user.id;
      const expiredToken = jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: -10 });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.COOKIE_NAME}=${expiredToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });

    it('returns 401 when token references a deleted user', async () => {
      const agent = request.agent(app);
      const regRes = await agent.post('/api/auth/register').send(validUser);
      await User.deleteOne({ _id: regRes.body.data.user.id });

      const res = await agent.get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('protects authenticated routes using requireAuth middleware', async () => {
      const isolatedApp = express();
      isolatedApp.use(cookieParser());
      isolatedApp.get('/protected-resource', requireAuth, (req, res) => {
        res.json({ success: true, data: { ownerId: req.user.id } });
      });
      isolatedApp.use(errorMiddleware);

      const unauthRes = await request(isolatedApp).get('/protected-resource');
      expect(unauthRes.status).toBe(401);

      const regRes = await request(app).post('/api/auth/register').send(validUser);
      const cookie = regRes.headers['set-cookie'][0].split(';')[0];

      const authRes = await request(isolatedApp)
        .get('/protected-resource')
        .set('Cookie', [cookie]);

      expect(authRes.status).toBe(200);
      expect(authRes.body.data.ownerId).toBe(regRes.body.data.user.id);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears the auth cookie and blocks subsequent authenticated requests', async () => {
      const agent = request.agent(app);
      await agent.post('/api/auth/register').send(validUser);

      const meBefore = await agent.get('/api/auth/me');
      expect(meBefore.status).toBe(200);

      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);
      expect(logoutRes.headers['set-cookie'][0]).toContain(`${env.COOKIE_NAME}=;`);

      const meAfter = await agent.get('/api/auth/me');
      expect(meAfter.status).toBe(401);
    });
  });

  describe('Authentication Rate Limiting', () => {
    it('returns 429 RATE_LIMITED after exceeding max auth attempts', async () => {
      const rateLimitedApp = createApp({
        authRateLimiter: createAuthRateLimiter({ windowMs: 60000, max: 2 }),
      });

      await request(rateLimitedApp).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'WrongPassword1',
      });
      await request(rateLimitedApp).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'WrongPassword1',
      });
      const thirdAttempt = await request(rateLimitedApp).post('/api/auth/login').send({
        email: 'user@example.com',
        password: 'WrongPassword1',
      });

      expect(thirdAttempt.status).toBe(429);
      expect(thirdAttempt.body).toEqual({
        success: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Please try again later.',
        },
      });
    });
  });
});
