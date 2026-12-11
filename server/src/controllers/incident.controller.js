const incidentService = require('../services/incident.service');
const { asyncHandler } = require('../utils/asyncHandler');

const listIncidents = asyncHandler(async (req, res) => {
  const { incidents, meta } = await incidentService.listIncidents(
    req.user.id,
    req.query
  );

  return res.status(200).json({
    success: true,
    data: { incidents },
    meta,
  });
});

const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(req.user.id, req.body);

  return res.status(201).json({
    success: true,
    data: { incident },
  });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.user.id, req.params.id);

  return res.status(200).json({
    success: true,
    data: { incident },
  });
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(
    req.user.id,
    req.params.id,
    req.body
  );

  return res.status(200).json({
    success: true,
    data: { incident },
  });
});

const transitionIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.transitionIncidentStatus(
    req.user.id,
    req.params.id,
    req.body
  );

  return res.status(200).json({
    success: true,
    data: { incident },
  });
});

const getIncidentUpdates = asyncHandler(async (req, res) => {
  const updates = await incidentService.getIncidentUpdates(req.user.id, req.params.id);

  return res.status(200).json({
    success: true,
    data: { updates },
  });
});

const addIncidentUpdate = asyncHandler(async (req, res) => {
  const { update, incident } = await incidentService.addIncidentUpdate(
    req.user.id,
    req.params.id,
    req.body
  );

  return res.status(201).json({
    success: true,
    data: { update, incident },
  });
});

module.exports = {
  listIncidents,
  createIncident,
  getIncidentById,
  updateIncident,
  transitionIncidentStatus,
  getIncidentUpdates,
  addIncidentUpdate,
};
