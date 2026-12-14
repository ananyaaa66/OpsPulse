const {
  Deployment,
  ALLOWED_DEPLOYMENT_TRANSITIONS,
} = require('../models/Deployment');
const { Service } = require('../models/Service');
const { ConflictError, NotFoundError } = require('../utils/errors');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { escapeRegex } = require('../validators/common.validator');

/**
 * Formats a Deployment document into a safe DTO, preserving service summary when populated.
 */
function formatDeployment(deployment) {
  const populatedService =
    deployment.serviceId &&
    typeof deployment.serviceId === 'object' &&
    deployment.serviceId._id
      ? deployment.serviceId
      : null;

  const serviceId = populatedService
    ? populatedService._id.toString()
    : deployment.serviceId
      ? deployment.serviceId.toString()
      : null;

  const formatted = {
    id: deployment._id.toString(),
    ownerId: deployment.ownerId.toString(),
    serviceId,
    version: deployment.version,
    environment: deployment.environment,
    status: deployment.status,
    releaseNotes: deployment.releaseNotes,
    failureReason: deployment.failureReason,
    rollbackReason: deployment.rollbackReason,
    startedAt: deployment.startedAt,
    completedAt: deployment.completedAt,
    rolledBackAt: deployment.rolledBackAt,
    createdAt: deployment.createdAt,
    updatedAt: deployment.updatedAt,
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
 * Validates whether a deployment status transition is permitted by the lifecycle state machine.
 */
function assertValidDeploymentTransition(currentStatus, targetStatus) {
  const allowedTransitions = ALLOWED_DEPLOYMENT_TRANSITIONS[currentStatus] || [];

  if (!allowedTransitions.includes(targetStatus)) {
    throw new ConflictError(
      `Cannot transition deployment from "${currentStatus}" to "${targetStatus}"`,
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
 * Creates a pending deployment referencing a service owned by the authenticated user.
 */
async function createDeployment(ownerId, payload) {
  const service = await Service.findOne({ _id: payload.serviceId, ownerId });
  if (!service) {
    throw new NotFoundError('Service not found', 'SERVICE_NOT_FOUND');
  }

  const deployment = await Deployment.create({
    ownerId,
    serviceId: service._id,
    version: payload.version,
    environment: payload.environment,
    status: 'pending',
    releaseNotes: payload.releaseNotes ?? '',
  });

  await deployment.populate('serviceId', 'name environment operationalStatus');
  return formatDeployment(deployment);
}

/**
 * Lists deployments owned by the authenticated user with service/environment/status filters and pagination.
 */
async function listDeployments(ownerId, query = {}) {
  const filter = { ownerId };

  if (query.serviceId) {
    filter.serviceId = query.serviceId;
  }

  if (query.environment) {
    filter.environment = query.environment;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.q) {
    const searchRegex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ version: searchRegex }, { releaseNotes: searchRegex }];
  }

  const { page, limit, skip } = getPaginationParams(query.page, query.limit);
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sortField = query.sortBy || 'createdAt';

  const [deployments, total] = await Promise.all([
    Deployment.find(filter)
      .populate('serviceId', 'name environment operationalStatus')
      .sort({ [sortField]: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    Deployment.countDocuments(filter),
  ]);

  return {
    deployments: deployments.map(formatDeployment),
    meta: buildPaginationMeta(page, limit, total),
  };
}

/**
 * Fetches a single deployment owned by the authenticated user.
 */
async function getDeploymentById(ownerId, deploymentId) {
  const deployment = await Deployment.findOne({ _id: deploymentId, ownerId })
    .populate('serviceId', 'name environment operationalStatus')
    .lean();

  if (!deployment) {
    throw new NotFoundError('Deployment not found', 'DEPLOYMENT_NOT_FOUND');
  }

  return formatDeployment(deployment);
}

/**
 * Advances a deployment along validated lifecycle transitions and updates timestamps/details.
 */
async function transitionDeploymentStatus(ownerId, deploymentId, payload) {
  const deployment = await Deployment.findOne({ _id: deploymentId, ownerId });

  if (!deployment) {
    throw new NotFoundError('Deployment not found', 'DEPLOYMENT_NOT_FOUND');
  }

  const previousStatus = deployment.status;
  assertValidDeploymentTransition(previousStatus, payload.status);

  const now = new Date();
  const updateFields = { status: payload.status };

  if (payload.status === 'in_progress') {
    updateFields.startedAt = now;
  } else if (payload.status === 'succeeded') {
    updateFields.completedAt = now;
  } else if (payload.status === 'failed') {
    updateFields.completedAt = now;
    updateFields.failureReason = payload.failureReason;
  } else if (payload.status === 'rolled_back') {
    updateFields.rolledBackAt = now;
    updateFields.rollbackReason = payload.rollbackReason;
  }

  const updated = await Deployment.findOneAndUpdate(
    { _id: deploymentId, ownerId, status: previousStatus },
    { $set: updateFields },
    { new: true, runValidators: true }
  ).populate('serviceId', 'name environment operationalStatus');

  if (!updated) {
    const latest = await Deployment.findOne({ _id: deploymentId, ownerId });
    if (!latest) {
      throw new NotFoundError('Deployment not found', 'DEPLOYMENT_NOT_FOUND');
    }
    assertValidDeploymentTransition(latest.status, payload.status);
    throw new ConflictError(
      'Deployment state changed concurrently; please retry',
      'INVALID_STATE_TRANSITION',
      {
        currentStatus: latest.status,
        targetStatus: payload.status,
        allowedTransitions: ALLOWED_DEPLOYMENT_TRANSITIONS[latest.status] || [],
      }
    );
  }

  return formatDeployment(updated);
}

module.exports = {
  formatDeployment,
  assertValidDeploymentTransition,
  createDeployment,
  listDeployments,
  getDeploymentById,
  transitionDeploymentStatus,
};
