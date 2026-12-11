const { z } = require('zod');
const {
  SERVICE_ENVIRONMENTS,
  SERVICE_OPERATIONAL_STATUSES,
} = require('../models/Service');
const {
  idParamSchema,
  paginationFields,
} = require('./common.validator');

const repositoryUrlSchema = z
  .string()
  .trim()
  .max(500, 'Repository URL cannot exceed 500 characters')
  .refine(
    (value) => {
      if (!value) {
        return true;
      }
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Repository URL must be a valid http or https URL' }
  );

const serviceBodyFields = {
  name: z
    .string({ required_error: 'Service name is required' })
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(80, 'Service name cannot exceed 80 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description cannot exceed 1000 characters'),
  environment: z.enum(SERVICE_ENVIRONMENTS, {
    required_error: 'Environment is required',
    invalid_type_error: 'Environment must be development, staging, or production',
  }),
  operationalStatus: z.enum(SERVICE_OPERATIONAL_STATUSES, {
    invalid_type_error:
      'Operational status must be operational, degraded, outage, or maintenance',
  }),
  owner: z
    .string()
    .trim()
    .min(2, 'Service owner must be at least 2 characters')
    .max(80, 'Service owner cannot exceed 80 characters'),
  repositoryUrl: repositoryUrlSchema,
};

const createServiceSchema = {
  body: z
    .object({
      name: serviceBodyFields.name,
      description: serviceBodyFields.description.optional().default(''),
      environment: serviceBodyFields.environment,
      operationalStatus: serviceBodyFields.operationalStatus
        .optional()
        .default('operational'),
      owner: serviceBodyFields.owner.optional(),
      repositoryUrl: serviceBodyFields.repositoryUrl.optional().default(''),
    })
    .strict(),
};

const updateServiceSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      name: serviceBodyFields.name.optional(),
      description: serviceBodyFields.description.optional(),
      environment: serviceBodyFields.environment.optional(),
      operationalStatus: serviceBodyFields.operationalStatus.optional(),
      owner: serviceBodyFields.owner.optional(),
      repositoryUrl: serviceBodyFields.repositoryUrl.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const listServicesSchema = {
  query: z
    .object({
      q: z.string().trim().max(100, 'Search query cannot exceed 100 characters').optional(),
      environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
      operationalStatus: z.enum(SERVICE_OPERATIONAL_STATUSES).optional(),
      owner: z.string().trim().max(80).optional(),
      sortBy: z.enum(['createdAt', 'updatedAt', 'name']).default('createdAt'),
      sortOrder: z.enum(['asc', 'desc']).default('desc'),
      ...paginationFields,
    })
    .strict(),
};

module.exports = {
  createServiceSchema,
  updateServiceSchema,
  listServicesSchema,
  serviceIdSchema: idParamSchema,
};
