const { z } = require('zod');

// ============================================
// AUTH SCHEMAS
// ============================================

const userCreateSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(2, 'Full name is required'),
  company: z.string().optional(),
  jobRole: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').optional(),
  email: z.string().email('Invalid email address').optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional(),
  age: z.union([z.coerce.number().int().min(13).max(120), z.literal(''), z.null()]).optional(),
  company: z.string().max(120).nullable().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

// ============================================
// DATASET SCHEMAS
// ============================================

const datasetCreateSchema = z.object({
  name: z.string().min(1, 'Dataset name is required').max(100),
  description: z.string().max(500).optional(),
});

// ============================================
// ANALYTICS QUERY SCHEMAS
// ============================================

const analyticsFilterSchema = z.object({
  datasetId: z.string().optional(),
  startDate: z.string().optional(),  // YYYY-MM-DD
  endDate: z.string().optional(),    // YYYY-MM-DD
  region: z.string().optional(),
  category: z.string().optional(),
  granularity: z.enum(['daily', 'monthly', 'yearly']).optional().default('monthly'),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

const forecastQuerySchema = z.object({
  datasetId: z.string().optional(),
  horizon: z.coerce.number().int().refine(
    (v) => [30, 60, 90].includes(v),
    { message: 'Horizon must be 30, 60, or 90' }
  ).optional().default(90),
});

const paginationSchema = z.object({
  skip: z.coerce.number().int().min(0).optional().default(0),
  take: z.coerce.number().int().min(1).max(100).optional().default(10),
});

const userRoleSchema = z.object({
  role: z.enum(['ANALYST', 'ADMIN', 'VIEWER']),
});

// ============================================
// VALIDATOR FUNCTION
// ============================================

/**
 * Validate data against a schema.
 * @param {object} data - Data to validate
 * @param {z.ZodSchema} schema - Zod schema
 * @returns {object} Validated and parsed data
 * @throws {Error} With statusCode 400 and errors array on failure
 */
const validate = (data, schema) => {
  const result = schema.safeParse(data);
  if (!result.success) {
    const rawErrors = result.error?.issues || result.error?.errors || [];
    const errors = rawErrors.map((e) => ({
      field: Array.isArray(e.path) ? e.path.join('.') : '',
      message: e.message,
    }));
    const error = new Error(errors[0]?.message || 'Validation failed');
    error.statusCode = 400;
    error.errors = errors;
    throw error;
  }
  return result.data;
};

module.exports = {
  validate,
  // Auth
  userCreateSchema,
  loginSchema,
  updateProfileSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  // Datasets
  datasetCreateSchema,
  // Analytics
  analyticsFilterSchema,
  forecastQuerySchema,
  paginationSchema,
  userRoleSchema,
};
