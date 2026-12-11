const { BadRequestError } = require('../utils/errors');

/**
 * Validates req.body, req.params, and req.query against Zod schemas.
 */
function validate(schemas = {}) {
  return function validateRequest(req, res, next) {
    const targets = ['params', 'query', 'body'];
    const details = [];

    for (const target of targets) {
      const schema = schemas[target];
      if (!schema) {
        continue;
      }

      const result = schema.safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          const fieldPath = issue.path.length > 0 ? issue.path.join('.') : target;
          details.push({
            location: target,
            field: fieldPath,
            message: issue.message,
          });
        }
      } else {
        req[target] = result.data;
      }
    }

    if (details.length > 0) {
      return next(new BadRequestError('Validation failed', 'VALIDATION_ERROR', details));
    }

    return next();
  };
}

module.exports = { validate };
