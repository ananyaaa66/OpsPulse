const express = require('express');
const deploymentController = require('../controllers/deployment.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  createDeploymentSchema,
  listDeploymentsSchema,
  deploymentIdSchema,
  updateDeploymentStatusSchema,
} = require('../validators/deployment.validator');

const router = express.Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listDeploymentsSchema), deploymentController.listDeployments)
  .post(validate(createDeploymentSchema), deploymentController.createDeployment);

router.get('/:id', validate(deploymentIdSchema), deploymentController.getDeploymentById);

router.patch(
  '/:id/status',
  validate(updateDeploymentStatusSchema),
  deploymentController.updateDeploymentStatus
);

module.exports = router;
