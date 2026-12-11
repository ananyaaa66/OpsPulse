const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { dashboardSummaryQuerySchema } = require('../validators/dashboard.validator');

const router = express.Router();

router.use(requireAuth);

router.get(
  '/summary',
  validate(dashboardSummaryQuerySchema),
  dashboardController.getSummary
);

module.exports = router;
