import { z } from 'zod';

export const INCIDENT_SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

export const ALLOWED_INCIDENT_TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['open', 'mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

export const createIncidentSchema = z.object({
  serviceId: z.string().min(1, 'Select an affected service'),
  deploymentId: z.string().optional().default(''),
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(160, 'Title cannot exceed 160 characters'),
  description: z
    .string()
    .trim()
    .min(3, 'Description must be at least 3 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  severity: z.enum(INCIDENT_SEVERITIES),
});

export const updateIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(160, 'Title cannot exceed 160 characters'),
  description: z
    .string()
    .trim()
    .min(3, 'Description must be at least 3 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  severity: z.enum(INCIDENT_SEVERITIES),
});

export const transitionIncidentStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  message: z
    .string()
    .trim()
    .max(1000, 'Message cannot exceed 1000 characters')
    .refine((val) => val.length === 0 || val.length >= 2, {
      message: 'Message must be at least 2 characters if provided',
    })
    .optional(),
});

export const addIncidentUpdateSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Update message must be at least 2 characters')
    .max(1000, 'Update message cannot exceed 1000 characters'),
});
