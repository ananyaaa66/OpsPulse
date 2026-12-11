const express = require('express');
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { authRateLimiter } = require('../middleware/rateLimit.middleware');
const { registerSchema, loginSchema } = require('../validators/auth.validator');

function createAuthRouter(limiter = authRateLimiter) {
  const router = express.Router();

  router.post('/register', limiter, validate(registerSchema), authController.register);
  router.post('/login', limiter, validate(loginSchema), authController.login);
  router.post('/logout', authController.logout);
  router.get('/me', requireAuth, authController.me);

  return router;
}

module.exports = { createAuthRouter };
