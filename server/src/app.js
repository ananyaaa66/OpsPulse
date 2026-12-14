const fs = require('fs');
const path = require('path');
const express = require('express');
const compression = require('compression');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const { createApiRouter } = require('./routes');
const { notFoundMiddleware } = require('./middleware/notFound.middleware');
const { errorMiddleware } = require('./middleware/error.middleware');

const DEFAULT_CLIENT_DIST_PATH = path.resolve(__dirname, '../../client/dist');

function compileOriginMatcher(pattern) {
  const normalized = pattern.trim().replace(/\/+$/, '');
  if (!normalized.includes('*')) {
    return (origin) => origin === normalized;
  }
  const escaped = normalized
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[a-zA-Z0-9-]+');
  const regex = new RegExp(`^${escaped}$`);
  return (origin) => regex.test(origin);
}

/**
 * Builds and configures the Express application without binding a port.
 */
function createApp(options = {}) {
  const runtimeEnv = options.env || env;
  const app = express();

  if (runtimeEnv.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: runtimeEnv.COOKIE_SECURE
        ? undefined
        : {
            useDefaults: true,
            directives: {
              'upgrade-insecure-requests': null,
            },
          },
    })
  );

  const allowedOriginPatterns = new Set(runtimeEnv.CLIENT_ORIGINS || []);
  if (runtimeEnv.RENDER_EXTERNAL_URL) {
    allowedOriginPatterns.add(runtimeEnv.RENDER_EXTERNAL_URL.replace(/\/+$/, ''));
  }
  const originMatchers = Array.from(allowedOriginPatterns, compileOriginMatcher);

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.get('host');
      const requestOrigin = host ? `${req.protocol}://${host}` : null;
      const isAllowed =
        !origin ||
        (requestOrigin && origin === requestOrigin) ||
        originMatchers.some((matches) => matches(origin));

      if (isAllowed) {
        return callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        });
      }

      return callback(new Error(`CORS blocked origin: ${origin}`));
    })
  );

  if (runtimeEnv.NODE_ENV !== 'test') {
    app.use(morgan(runtimeEnv.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(compression());

  app.use('/api', createApiRouter({ authRateLimiter: options.authRateLimiter }));
  app.use('/api', notFoundMiddleware);

  const clientDistPath = options.clientDistPath || DEFAULT_CLIENT_DIST_PATH;
  const clientIndexPath = path.join(clientDistPath, 'index.html');
  const shouldServeClient =
    (options.serveClient ?? runtimeEnv.SERVE_CLIENT ?? runtimeEnv.NODE_ENV !== 'test') &&
    fs.existsSync(clientIndexPath);

  if (shouldServeClient) {
    app.use(
      express.static(clientDistPath, {
        index: false,
        maxAge: '1y',
        immutable: true,
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store');
          }
        },
      })
    );

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/assets/')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-store');
      return res.sendFile(clientIndexPath);
    });
  }

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

const app = createApp();

module.exports = { app, createApp };
