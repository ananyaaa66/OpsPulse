const { z } = require('zod');
const {
  DEPLOYMENT_ENVIRONMENTS,
  DEPLOYMENT_STATUSES,
} = require('../models/Deployment');
const {
  objectIdSchema,
  idParamSchema,
  paginationFields,
} = require('./common.validator');

const createDeploymentSchema = {
  body: z
    .object({
      serviceId: objectIdSchema,
      version: z
        .string({ required_error: 'Version is required' })
        .trim()
        .min(1, 'Version must be at least 1 character')
        .max(80, 'Version cannot exceed 80 characters'),
      environment: z.enum(DEPLOYMENT_ENVIRONMENTS, {
        required_error: 'Environment is required',
        invalid_type_error: 'Environment must be development, staging, or production',
      }),
      releaseNotes: z
        .string()
        .trim()
        .max(2000, 'Release notes cannot exceed 2000 characters')
        .optional()
        .default(''),
    })
    .strict(),
};

const listDeploymentsSchema = {
  query: z
    .object({
      serviceId: objectIdSchema.optional(),
      environment: z.enum(DEPLOYMENT_ENVIRONMENTS).optional(),
      status: z.enum(DEPLOYMENT_STATUSES).optional(),
      q: z
        .string()
        .trim()
        .max(100, 'Search query cannot exceed 100 characters')
        .optional(),
      sortBy: z.enum(['createdAt', 'updatedAt', 'version']).default('createdAt'),
      sortOrder: z.enum(['asc', 'desc']).default('desc'),
      ...paginationFields,
    })
    .strict(),
};

const updateDeploymentStatusSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      status: z.enum(DEPLOYMENT_STATUSES, {
        required_error: 'Target status is required',
        invalid_type_error:
          'Status must be pending, in_progress, succeeded, failed, or rolled_back',
      }),
      failureReason: z
        .string()
        .trim()
        .min(3, 'Failure reason must be at least 3 characters')
        .max(500, 'Failure reason cannot exceed 500 characters')
        .optional(),
      rollbackReason: z
        .string()
        .trim()
        .min(3, 'Rollback reason must be at least 3 characters')
        .max(500, 'Rollback reason cannot exceed 500 characters')
        .optional(),
    })
    .strict()
    .superRefine((data, ctx) => {
      if (data.status === 'failed' && !data.failureReason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['failureReason'],
          message: 'Failure reason is required when marking a deployment as failed',
        });
      }

      if (data.status !== 'failed' && data.failureReason !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['failureReason'],
          message: 'Failure reason is only applicable when status is failed',
        });
      }

      if (data.status === 'rolled_back' && !data.rollbackReason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rollbackReason'],
          message: 'Rollback reason is required when rolling back a deployment',
        });
      }

      if (data.status !== 'rolled_back' && data.rollbackReason !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rollbackReason'],
          message: 'Rollback reason is only applicable when status is rolled_back',
        });
      }
    }),
};

module.exports = {
  createDeploymentSchema,
  listDeploymentsSchema,
  updateDeploymentStatusSchema,
  deploymentIdSchema: idParamSchema,
};
