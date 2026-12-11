const express = require('express');
const incidentController = require('../controllers/incident.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  createIncidentSchema,
  listIncidentsSchema,
  updateIncidentSchema,
  transitionIncidentStatusSchema,
  addIncidentUpdateSchema,
  incidentIdSchema,
} = require('../validators/incident.validator');

const router = express.Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listIncidentsSchema), incidentController.listIncidents)
  .post(validate(createIncidentSchema), incidentController.createIncident);

router
  .route('/:id')
  .get(validate(incidentIdSchema), incidentController.getIncidentById)
  .patch(validate(updateIncidentSchema), incidentController.updateIncident);

router.patch(
  '/:id/status',
  validate(transitionIncidentStatusSchema),
  incidentController.transitionIncidentStatus
);

router
  .route('/:id/updates')
  .get(validate(incidentIdSchema), incidentController.getIncidentUpdates)
  .post(validate(addIncidentUpdateSchema), incidentController.addIncidentUpdate);

module.exports = router;
