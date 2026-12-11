const { z } = require('zod');

const dashboardSummaryQuerySchema = {
  query: z
    .object({
      windowDays: z.coerce
        .number()
        .int()
        .min(1, 'windowDays must be at least 1')
        .max(365, 'windowDays cannot exceed 365')
        .default(30),
      recentLimit: z.coerce
        .number()
        .int()
        .min(1, 'recentLimit must be at least 1')
        .max(20, 'recentLimit cannot exceed 20')
        .default(5),
    })
    .strict(),
};

module.exports = {
  dashboardSummaryQuerySchema,
};
