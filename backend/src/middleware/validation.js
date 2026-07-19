const { validate } = require('../utils/validators');

/**
 * Middleware factory to validate request body against a Zod schema
 * @param {z.ZodSchema} schema - Zod schema to validate against
 * @returns {Function} Express middleware
 */
const validateBody = (schema) => {
  return (req, res, next) => {
    try {
      const validated = validate(req.body, schema);
      req.body = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Middleware factory to validate request query against a Zod schema
 * @param {z.ZodSchema} schema - Zod schema to validate against
 * @returns {Function} Express middleware
 */
const validateQuery = (schema) => {
  return (req, res, next) => {
    try {
      const validated = validate(req.query, schema);
      req.query = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  validateBody,
  validateQuery,
};
