const mongoose = require('mongoose');
const {
  Incident,
  ALLOWED_INCIDENT_TRANSITIONS,
} = require('../models/Incident');
const { Service } = require('../models/Service');
const { Deployment } = require('../models/Deployment');
const { ConflictError, NotFoundError } = require('../utils/errors');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { escapeRegex } = require('../validators/common.validator');

/**
 * Formats an embedded Incident timeline update entry into a clean DTO.
 */
function formatIncidentUpdate(update) {
  const populatedAuthor =
    update.createdBy && typeof update.createdBy === 'object' && update.createdBy._id
      ? update.createdBy
      : null;

  const createdById = populatedAuthor
    ? populatedAuthor._id.toString()
    : update.createdBy.toString();

  const formatted = {
    id: update._id.toString(),
    message: update.message,
    status: update.status ?? null,
    createdBy: createdById,
    createdAt: update.createdAt,
  };

  if (populatedAuthor) {
    formatted.author = {
      id: populatedAuthor._id.toString(),
      name: populatedAuthor.name,
      email: populatedAuthor.email,
    };
  }

  return formatted;
}

/**
 * Formats an Incident document into a safe DTO with chronologically sorted timeline updates.
 */
function formatIncident(incident) {
  const populatedService =
    incident.serviceId &&
    typeof incident.serviceId === 'object' &&
    incident.serviceId._id
      ? incident.serviceId
      : null;

  const serviceId = populatedService
    ? populatedService._id.toString()
    : incident.serviceId
      ? incident.serviceId.toString()
      : null;

  const sortedUpdates = [...(incident.updates || [])]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(formatIncidentUpdate);

  const formatted = {
    id: incident._id.toString(),
    ownerId: incident.ownerId.toString(),
    serviceId,
    deploymentId: incident.deploymentId ? incident.deploymentId.toString() : null,
    title: incident.title,
    description: incident.description,
    severity: incident.severity,
    status: incident.status,
    startedAt: incident.startedAt,
    resolvedAt: incident.resolvedAt,
    updates: sortedUpdates,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };

  if (populatedService) {
    formatted.service = {
      id: populatedService._id.toString(),
      name: populatedService.name,
      environment: populatedService.environment,
      operationalStatus: populatedService.operationalStatus,
    };
  }

  return formatted;
}

/**
 * Enforces allowed incident status transitions.
 */
function assertValidIncidentTransition(currentStatus, targetStatus) {
  const allowedTransitions = ALLOWED_INCIDENT_TRANSITIONS[currentStatus] || [];

  if (!allowedTransitions.includes(targetStatus)) {
    throw new ConflictError(
      `Cannot transition incident from "${currentStatus}" to "${targetStatus}"`,
      'INVALID_STATE_TRANSITION',
      {
        currentStatus,
        targetStatus,
        allowedTransitions,
      }
    );
  }
}

/**
 * Creates a new incident referencing an owned service and records the initial timeline entry.
 */
async function createIncident(ownerId, payload) {
  const service = await Service.findOne({ _id: payload.serviceId, ownerId });
  if (!service) {
    throw new NotFoundError('Service not found', 'SERVICE_NOT_FOUND');
  }

  if (payload.deploymentId) {
    const deployment = await Deployment.findOne({
      _id: payload.deploymentId,
      ownerId,
      serviceId: service._id,
    });
    if (!deployment) {
      throw new NotFoundError('Deployment not found for this service', 'DEPLOYMENT_NOT_FOUND');
    }
  }

  const now = new Date();

  const incident = await Incident.create({
    ownerId,
    serviceId: service._id,
    deploymentId: payload.deploymentId || null,
    title: payload.title,
    description: payload.description,
    severity: payload.severity,
    status: 'open',
    startedAt: now,
    resolvedAt: null,
    updates: [
      {
        message: 'Incident opened',
        status: 'open',
        createdBy: ownerId,
        createdAt: now,
      },
    ],
  });

  await incident.populate([
    { path: 'serviceId', select: 'name environment operationalStatus' },
    { path: 'updates.createdBy', select: 'name email' },
  ]);

  return formatIncident(incident);
}

/**
 * Lists incidents owned by the current user with severity/status/service filters and pagination.
 */
async function listIncidents(ownerId, query = {}) {
  const filter = { ownerId };

  if (query.serviceId) {
    filter.serviceId = query.serviceId;
  }

  if (query.severity) {
    filter.severity = query.severity;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.q) {
    const searchRegex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: searchRegex }, { description: searchRegex }];
  }

  const { page, limit, skip } = getPaginationParams(query.page, query.limit);
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sortField = query.sortBy || 'createdAt';

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate('serviceId', 'name environment operationalStatus')
      .populate('updates.createdBy', 'name email')
      .sort({ [sortField]: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    incidents: incidents.map(formatIncident),
    meta: buildPaginationMeta(page, limit, total),
  };
}

/**
 * Fetches a single owned incident including its full chronological timeline.
 */
async function getIncidentById(ownerId, incidentId) {
  const incident = await Incident.findOne({ _id: incidentId, ownerId })
    .populate('serviceId', 'name environment operationalStatus')
    .populate('updates.createdBy', 'name email')
    .lean();

  if (!incident) {
    throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
  }

  return formatIncident(incident);
}

/**
 * Updates editable incident metadata (title, description, severity) while preserving timeline history.
 */
async function updateIncident(ownerId, incidentId, updates) {
  const incident = await Incident.findOne({ _id: incidentId, ownerId });
  if (!incident) {
    throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
  }

  const previousSeverity = incident.severity;
  const setFields = {};

  if (updates.title !== undefined) {
    setFields.title = updates.title;
  }
  if (updates.description !== undefined) {
    setFields.description = updates.description;
  }
  if (updates.severity !== undefined) {
    setFields.severity = updates.severity;
  }

  const severityChanged = Boolean(updates.severity && updates.severity !== previousSeverity);
  const filter = severityChanged
    ? { _id: incidentId, ownerId, severity: previousSeverity }
    : { _id: incidentId, ownerId };

  const updateDoc = severityChanged
    ? {
        $set: setFields,
        $push: {
          updates: {
            _id: new mongoose.Types.ObjectId(),
            message: `Severity changed from ${previousSeverity} to ${updates.severity}`,
            status: null,
            createdBy: ownerId,
            createdAt: new Date(),
          },
        },
      }
    : { $set: setFields };

  const updated = await Incident.findOneAndUpdate(filter, updateDoc, {
    new: true,
    runValidators: true,
  })
    .populate('serviceId', 'name environment operationalStatus')
    .populate('updates.createdBy', 'name email');

  if (!updated) {
    const latest = await Incident.findOne({ _id: incidentId, ownerId });
    if (!latest) {
      throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
    }
    throw new ConflictError(
      'Incident severity changed concurrently; please refresh and retry',
      'CONFLICT'
    );
  }

  return formatIncident(updated);
}

/**
 * Transitions incident status along validated rules, sets resolution time, and appends timeline entry.
 */
async function transitionIncidentStatus(ownerId, incidentId, payload) {
  const incident = await Incident.findOne({ _id: incidentId, ownerId });
  if (!incident) {
    throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
  }

  const previousStatus = incident.status;
  assertValidIncidentTransition(previousStatus, payload.status);

  const now = new Date();
  const statusFields = { status: payload.status };

  if (payload.status === 'resolved') {
    statusFields.resolvedAt = now;
  } else if (previousStatus === 'resolved') {
    statusFields.resolvedAt = null;
  }

  const entry = {
    _id: new mongoose.Types.ObjectId(),
    message:
      payload.message || `Status changed from ${previousStatus} to ${payload.status}`,
    status: payload.status,
    createdBy: ownerId,
    createdAt: now,
  };

  const updated = await Incident.findOneAndUpdate(
    { _id: incidentId, ownerId, status: previousStatus },
    {
      $set: statusFields,
      $push: { updates: entry },
    },
    { new: true, runValidators: true }
  )
    .populate('serviceId', 'name environment operationalStatus')
    .populate('updates.createdBy', 'name email');

  if (!updated) {
    const latest = await Incident.findOne({ _id: incidentId, ownerId });
    if (!latest) {
      throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
    }
    assertValidIncidentTransition(latest.status, payload.status);
    throw new ConflictError(
      'Incident state changed concurrently; please retry',
      'INVALID_STATE_TRANSITION',
      {
        currentStatus: latest.status,
        targetStatus: payload.status,
        allowedTransitions: ALLOWED_INCIDENT_TRANSITIONS[latest.status] || [],
      }
    );
  }

  return formatIncident(updated);
}

/**
 * Returns chronological timeline updates for an owned incident.
 */
async function getIncidentUpdates(ownerId, incidentId) {
  const incident = await getIncidentById(ownerId, incidentId);
  return incident.updates;
}

/**
 * Appends a chronological incident timeline update without mutating status or previous entries.
 */
async function addIncidentUpdate(ownerId, incidentId, payload) {
  const now = new Date();
  const addedSubdocObjectId = new mongoose.Types.ObjectId();

  const updated = await Incident.findOneAndUpdate(
    { _id: incidentId, ownerId },
    {
      $push: {
        updates: {
          _id: addedSubdocObjectId,
          message: payload.message,
          status: null,
          createdBy: ownerId,
          createdAt: now,
        },
      },
    },
    { new: true, runValidators: true }
  )
    .populate('serviceId', 'name environment operationalStatus')
    .populate('updates.createdBy', 'name email');

  if (!updated) {
    throw new NotFoundError('Incident not found', 'INCIDENT_NOT_FOUND');
  }

  const addedSubdocId = addedSubdocObjectId.toString();
  const formatted = formatIncident(updated);
  const addedUpdate = formatted.updates.find((entry) => entry.id === addedSubdocId);

  return {
    update: addedUpdate,
    incident: formatted,
  };
}

module.exports = {
  formatIncident,
  formatIncidentUpdate,
  assertValidIncidentTransition,
  createIncident,
  listIncidents,
  getIncidentById,
  updateIncident,
  transitionIncidentStatus,
  getIncidentUpdates,
  addIncidentUpdate,
};
