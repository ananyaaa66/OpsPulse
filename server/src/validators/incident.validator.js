const { z } = require('zod');
const {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} = require('../models/Incident');
const {
  objectIdSchema,
  idParamSchema,
  paginationFields,
} = require('./common.validator');

const incidentTextFields = {
  title: z
    .string({ required_error: 'Incident title is required' })
    .trim()
    .min(3, 'Incident title must be at least 3 characters')
    .max(160, 'Incident title cannot exceed 160 characters'),
  description: z
    .string({ required_error: 'Incident description is required' })
    .trim()
    .min(3, 'Incident description must be at least 3 characters')
    .max(2000, 'Incident description cannot exceed 2000 characters'),
  severity: z.enum(INCIDENT_SEVERITIES, {
    required_error: 'Severity is required',
    invalid_type_error: 'Severity must be SEV1, SEV2, SEV3, or SEV4',
  }),
};

const createIncidentSchema = {
  body: z
    .object({
      serviceId: objectIdSchema,
      deploymentId: objectIdSchema.nullable().optional(),
      title: incidentTextFields.title,
      description: incidentTextFields.description,
      severity: incidentTextFields.severity,
    })
    .strict(),
};

const listIncidentsSchema = {
  query: z
    .object({
      serviceId: objectIdSchema.optional(),
      severity: z.enum(INCIDENT_SEVERITIES).optional(),
      status: z.enum(INCIDENT_STATUSES).optional(),
      q: z
        .string()
        .trim()
        .max(100, 'Search query cannot exceed 100 characters')
        .optional(),
      sortBy: z
        .enum(['createdAt', 'updatedAt', 'startedAt', 'severity'])
        .default('createdAt'),
      sortOrder: z.enum(['asc', 'desc']).default('desc'),
      ...paginationFields,
    })
    .strict(),
};

const updateIncidentSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      title: incidentTextFields.title.optional(),
      description: incidentTextFields.description.optional(),
      severity: incidentTextFields.severity.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

const transitionIncidentStatusSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      status: z.enum(INCIDENT_STATUSES, {
        required_error: 'Target status is required',
        invalid_type_error: 'Status must be open, investigating, mitigated, or resolved',
      }),
      message: z
        .string()
        .trim()
        .min(2, 'Status update message must be at least 2 characters')
        .max(1000, 'Status update message cannot exceed 1000 characters')
        .optional(),
    })
    .strict(),
};

const addIncidentUpdateSchema = {
  params: idParamSchema.params,
  body: z
    .object({
      message: z
        .string({ required_error: 'Update message is required' })
        .trim()
        .min(2, 'Update message must be at least 2 characters')
        .max(1000, 'Update message cannot exceed 1000 characters'),
    })
    .strict(),
};

module.exports = {
  createIncidentSchema,
  listIncidentsSchema,
  updateIncidentSchema,
  transitionIncidentStatusSchema,
  addIncidentUpdateSchema,
  incidentIdSchema: idParamSchema,
};
