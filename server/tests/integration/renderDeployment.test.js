const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { loadEnv } = require('../../src/config/env');

describe('Single-Service Render Deployment Configuration', () => {
  let tempDistDir;
  let spaApp;

  beforeAll(() => {
    tempDistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opspulse-dist-'));
    fs.mkdirSync(path.join(tempDistDir, 'assets'), { recursive: true });
    fs.writeFileSync(
      path.join(tempDistDir, 'index.html'),
      '<!doctype html><html><body><div id="root">OpsPulse SPA</div></body></html>',
      'utf8'
    );
    fs.writeFileSync(
      path.join(tempDistDir, 'assets', 'main-abc123.js'),
      'console.log("opspulse-bundle");',
      'utf8'
    );

    const prodLikeEnv = loadEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://cluster.example.net/opspulse',
      JWT_SECRET: 'render_deployment_test_secret_minimum_32_characters',
      CLIENT_ORIGIN: 'http://localhost:5173',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'lax',
    });

    spaApp = createApp({
      env: prodLikeEnv,
      serveClient: true,
      clientDistPath: tempDistDir,
    });
  });

  afterAll(() => {
    if (tempDistDir && fs.existsSync(tempDistDir)) {
      fs.rmSync(tempDistDir, { recursive: true, force: true });
    }
  });

  it('defaults HOST to 0.0.0.0 and supports lax+secure cookies and RENDER_EXTERNAL_URL', () => {
    const prodEnv = loadEnv({
      NODE_ENV: 'production',
      PORT: '10000',
      MONGODB_URI: 'mongodb+srv://cluster.example.net/opspulse',
      JWT_SECRET: 'render_deployment_test_secret_minimum_32_characters',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'lax',
      RENDER_EXTERNAL_URL: 'https://opspulse.onrender.com/',
    });

    expect(prodEnv.HOST).toBe('0.0.0.0');
    expect(prodEnv.PORT).toBe(10000);
    expect(prodEnv.COOKIE_SECURE).toBe(true);
    expect(prodEnv.COOKIE_SAME_SITE).toBe('lax');
    expect(prodEnv.RENDER_EXTERNAL_URL).toBe('https://opspulse.onrender.com');
  });

  it('serves built React index.html on root and React Router refresh routes with no-store cache', async () => {
    const routes = [
      '/',
      '/login',
      '/services',
      '/services/507f1f77bcf86cd799439011',
      '/deployments/507f1f77bcf86cd799439012',
      '/incidents/507f1f77bcf86cd799439013',
    ];

    for (const routePath of routes) {
      const res = await request(spaApp).get(routePath);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.text).toContain('<div id="root">OpsPulse SPA</div>');
    }
  });

  it('serves static JS assets and returns 404 JSON for missing assets or unknown /api routes', async () => {
    const assetRes = await request(spaApp).get('/assets/main-abc123.js');
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers['content-type']).toContain('javascript');
    expect(assetRes.text).toContain('opspulse-bundle');

    const missingAssetRes = await request(spaApp).get('/assets/missing.js');
    expect(missingAssetRes.status).toBe(404);
    expect(missingAssetRes.body.error.code).toBe('ROUTE_NOT_FOUND');

    const unknownApiGet = await request(spaApp).get('/api/unknown-endpoint');
    expect(unknownApiGet.status).toBe(404);
    expect(unknownApiGet.body).toEqual({
      success: false,
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found: GET /api/unknown-endpoint',
      },
    });

    const unknownApiPost = await request(spaApp).post('/api/unknown-endpoint').send({});
    expect(unknownApiPost.status).toBe(404);
    expect(unknownApiPost.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('preserves /api/health and permits same-origin HTTPS requests behind Render reverse proxy while blocking foreign origins', async () => {
    const healthRes = await request(spaApp).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.database).toBe('connected');

    const sameOriginRegister = await request(spaApp)
      .post('/api/auth/register')
      .set('Host', 'opspulse-app.onrender.com')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://opspulse-app.onrender.com')
      .send({
        name: 'Render Admin',
        email: 'render@opspulse.dev',
        password: 'Password123',
      });

    expect(sameOriginRegister.status).toBe(201);
    expect(sameOriginRegister.body.success).toBe(true);

    const blockedCrossOrigin = await request(spaApp)
      .post('/api/auth/login')
      .set('Host', 'opspulse-app.onrender.com')
      .set('X-Forwarded-Proto', 'https')
      .set('Origin', 'https://attacker.example.com')
      .send({
        email: 'render@opspulse.dev',
        password: 'Password123',
      });

    expect(blockedCrossOrigin.status).toBe(403);
    expect(blockedCrossOrigin.body.error.code).toBe('CORS_FORBIDDEN');
  });

  it('normalizes trailing slashes and supports scoped wildcard origins in CLIENT_ORIGIN', async () => {
    const wildcardEnv = loadEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://cluster.example.net/opspulse',
      JWT_SECRET: 'render_deployment_test_secret_minimum_32_characters',
      CLIENT_ORIGIN:
        'https://ops-pulse.vercel.app/, https://ops-pulse-*-ananya-singhs-projects-664104c4.vercel.app/',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'none',
    });

    expect(wildcardEnv.CLIENT_ORIGINS).toEqual([
      'https://ops-pulse.vercel.app',
      'https://ops-pulse-*-ananya-singhs-projects-664104c4.vercel.app',
    ]);

    const wildcardApp = createApp({ env: wildcardEnv, serveClient: false });

    const exactRes = await request(wildcardApp)
      .get('/api/health')
      .set('Origin', 'https://ops-pulse.vercel.app');
    expect(exactRes.status).toBe(200);
    expect(exactRes.headers['access-control-allow-origin']).toBe(
      'https://ops-pulse.vercel.app'
    );

    const previewRes = await request(wildcardApp)
      .get('/api/health')
      .set(
        'Origin',
        'https://ops-pulse-os2wos54w-ananya-singhs-projects-664104c4.vercel.app'
      );
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers['access-control-allow-origin']).toBe(
      'https://ops-pulse-os2wos54w-ananya-singhs-projects-664104c4.vercel.app'
    );

    const unrelatedVercel = await request(wildcardApp)
      .get('/api/health')
      .set('Origin', 'https://evil-attacker.vercel.app');
    expect(unrelatedVercel.status).toBe(403);
    expect(unrelatedVercel.body.error.code).toBe('CORS_FORBIDDEN');
  });
});
