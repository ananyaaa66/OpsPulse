const express = require('express');
const serviceController = require('../controllers/service.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  createServiceSchema,
  updateServiceSchema,
  listServicesSchema,
  serviceIdSchema,
} = require('../validators/service.validator');

const router = express.Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listServicesSchema), serviceController.listServices)
  .post(validate(createServiceSchema), serviceController.createService);

router
  .route('/:id')
  .get(validate(serviceIdSchema), serviceController.getServiceById)
  .patch(validate(updateServiceSchema), serviceController.updateService)
  .delete(validate(serviceIdSchema), serviceController.deleteService);

module.exports = router;
