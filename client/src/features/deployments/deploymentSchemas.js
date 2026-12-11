import { z } from 'zod';
import { SERVICE_ENVIRONMENTS } from '../services/serviceSchemas';

export const DEPLOYMENT_ENVIRONMENTS = SERVICE_ENVIRONMENTS;

export const DEPLOYMENT_STATUSES = [
  'pending',
  'in_progress',
  'succeeded',
  'failed',
  'rolled_back',
];

export const ALLOWED_DEPLOYMENT_TRANSITIONS = {
  pending: ['in_progress', 'failed'],
  in_progress: ['succeeded', 'failed'],
  succeeded: ['rolled_back'],
  failed: ['rolled_back'],
  rolled_back: [],
};

export const createDeploymentSchema = z.object({
  serviceId: z.string().min(1, 'Select a target service'),
  version: z
    .string()
    .trim()
    .min(1, 'Version is required')
    .max(80, 'Version cannot exceed 80 characters'),
  environment: z.enum(DEPLOYMENT_ENVIRONMENTS),
  releaseNotes: z
    .string()
    .trim()
    .max(2000, 'Release notes cannot exceed 2000 characters')
    .default(''),
});

export const transitionDeploymentSchema = z
  .object({
    status: z.enum(DEPLOYMENT_STATUSES),
    failureReason: z.string().trim().optional(),
    rollbackReason: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'failed' && (!data.failureReason || data.failureReason.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['failureReason'],
        message: 'Failure reason must be at least 3 characters',
      });
    }
    if (
      data.status === 'rolled_back' &&
      (!data.rollbackReason || data.rollbackReason.length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rollbackReason'],
        message: 'Rollback reason must be at least 3 characters',
      });
    }
  });
