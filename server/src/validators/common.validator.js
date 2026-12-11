const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const objectIdSchema = z
  .string({ required_error: 'Resource ID is required' })
  .trim()
  .regex(OBJECT_ID_REGEX, 'Invalid resource ID format');

const idParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

const paginationFields = {
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(50, 'Limit cannot exceed 50')
    .default(10),
};

/**
 * Escapes RegExp special characters so user search queries execute safely.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  OBJECT_ID_REGEX,
  objectIdSchema,
  idParamSchema,
  paginationFields,
  escapeRegex,
};
