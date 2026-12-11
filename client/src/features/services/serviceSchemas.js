import { z } from 'zod';

export const SERVICE_ENVIRONMENTS = ['development', 'staging', 'production'];
export const SERVICE_OPERATIONAL_STATUSES = [
  'operational',
  'degraded',
  'outage',
  'maintenance',
];

export const serviceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(80, 'Service name cannot exceed 80 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description cannot exceed 1000 characters')
    .default(''),
  environment: z.enum(SERVICE_ENVIRONMENTS),
  operationalStatus: z.enum(SERVICE_OPERATIONAL_STATUSES),
  owner: z
    .string()
    .trim()
    .min(2, 'Owner/team must be at least 2 characters')
    .max(80, 'Owner/team cannot exceed 80 characters'),
  repositoryUrl: z
    .string()
    .trim()
    .max(500, 'Repository URL cannot exceed 500 characters')
    .refine(
      (value) => {
        if (!value) return true;
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid http:// or https:// URL' }
    )
    .default(''),
});
