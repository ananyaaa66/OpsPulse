const mongoose = require('mongoose');
const { Service } = require('../models/Service');
const { ConflictError, NotFoundError } = require('../utils/errors');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { escapeRegex } = require('../validators/common.validator');

/**
 * Formats a Service document into a safe, consistent API DTO.
 */
function formatService(service) {
  return {
    id: service._id.toString(),
    ownerId: service.ownerId.toString(),
    name: service.name,
    description: service.description,
    environment: service.environment,
    operationalStatus: service.operationalStatus,
    owner: service.owner,
    repositoryUrl: service.repositoryUrl,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

/**
 * Counts deployments and non-resolved incidents referencing a service within owner scope.
 */
async function countServiceDependencies(ownerId, serviceId) {
  const ownerObjectId = new mongoose.Types.ObjectId(ownerId);
  const serviceObjectId = new mongoose.Types.ObjectId(serviceId);

  const deploymentsCollection =
    mongoose.models.Deployment || mongoose.connection.db.collection('deployments');
  const incidentsCollection =
    mongoose.models.Incident || mongoose.connection.db.collection('incidents');

  const [deploymentCount, activeIncidentCount] = await Promise.all([
    deploymentsCollection.countDocuments({
      ownerId: ownerObjectId,
      serviceId: serviceObjectId,
    }),
    incidentsCollection.countDocuments({
      ownerId: ownerObjectId,
      serviceId: serviceObjectId,
      status: { $ne: 'resolved' },
    }),
  ]);

  return { deploymentCount, activeIncidentCount };
}

/**
 * Creates a new service scoped to the authenticated user.
 */
async function createService(user, payload) {
  try {
    const service = await Service.create({
      ownerId: user.id,
      name: payload.name,
      description: payload.description ?? '',
      environment: payload.environment,
      operationalStatus: payload.operationalStatus ?? 'operational',
      owner: payload.owner || user.name,
      repositoryUrl: payload.repositoryUrl ?? '',
    });

    return formatService(service);
  } catch (err) {
    if (err && err.code === 11000) {
      throw new ConflictError(
        'A service with this name already exists',
        'SERVICE_NAME_EXISTS'
      );
    }
    throw err;
  }
}

/**
 * Lists services owned by the authenticated user with search, filters, sorting, and pagination.
 */
async function listServices(ownerId, query = {}) {
  const filter = { ownerId };

  if (query.environment) {
    filter.environment = query.environment;
  }

  if (query.operationalStatus) {
    filter.operationalStatus = query.operationalStatus;
  }

  if (query.owner) {
    filter.owner = new RegExp(escapeRegex(query.owner), 'i');
  }

  if (query.q) {
    const searchRegex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [
      { name: searchRegex },
      { description: searchRegex },
      { owner: searchRegex },
    ];
  }

  const { page, limit, skip } = getPaginationParams(query.page, query.limit);
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sortField = query.sortBy || 'createdAt';

  const [services, total] = await Promise.all([
    Service.find(filter)
      .sort({ [sortField]: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    Service.countDocuments(filter),
  ]);

  return {
    services: services.map(formatService),
    meta: buildPaginationMeta(page, limit, total),
  };
}

/**
 * Fetches a single service owned by the authenticated user.
 */
async function getServiceById(ownerId, serviceId) {
  const service = await Service.findOne({ _id: serviceId, ownerId }).lean();
  if (!service) {
    throw new NotFoundError('Service not found', 'SERVICE_NOT_FOUND');
  }
  return formatService(service);
}

/**
 * Updates a service owned by the authenticated user.
 */
async function updateService(ownerId, serviceId, updates) {
  try {
    const service = await Service.findOneAndUpdate(
      { _id: serviceId, ownerId },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!service) {
      throw new NotFoundError('Service not found', 'SERVICE_NOT_FOUND');
    }

    return formatService(service);
  } catch (err) {
    if (err && err.code === 11000) {
      throw new ConflictError(
        'A service with this name already exists',
        'SERVICE_NAME_EXISTS'
      );
    }
    throw err;
  }
}

/**
 * Deletes a service owned by the authenticated user if no related deployments or active incidents exist.
 */
async function deleteService(ownerId, serviceId) {
  const service = await Service.findOne({ _id: serviceId, ownerId });
  if (!service) {
    throw new NotFoundError('Service not found', 'SERVICE_NOT_FOUND');
  }

  const { deploymentCount, activeIncidentCount } = await countServiceDependencies(
    ownerId,
    serviceId
  );

  if (deploymentCount > 0 || activeIncidentCount > 0) {
    throw new ConflictError(
      'Cannot delete service while related deployments or active incidents exist',
      'SERVICE_HAS_DEPENDENCIES',
      { deploymentCount, activeIncidentCount }
    );
  }

  await Service.deleteOne({ _id: serviceId, ownerId });
  return { id: serviceId };
}

module.exports = {
  formatService,
  createService,
  listServices,
  getServiceById,
  updateService,
  deleteService,
};
