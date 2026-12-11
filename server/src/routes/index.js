const express = require('express');
const healthRoutes = require('./health.routes');
const { createAuthRouter } = require('./auth.routes');
const serviceRoutes = require('./service.routes');
const deploymentRoutes = require('./deployment.routes');
const incidentRoutes = require('./incident.routes');
const dashboardRoutes = require('./dashboard.routes');

function createApiRouter(options = {}) {
  const router = express.Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRouter(options.authRateLimiter));
  router.use('/services', serviceRoutes);
  router.use('/deployments', deploymentRoutes);
  router.use('/incidents', incidentRoutes);
  router.use('/dashboard', dashboardRoutes);

  return router;
}

module.exports = { createApiRouter };
