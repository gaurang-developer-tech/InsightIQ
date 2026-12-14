const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateBody } = require('../middleware/validation');
const {
  userCreateSchema,
  loginSchema,
  updateProfileSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('../utils/validators');

const router = express.Router();

/**
 * AUTH ROUTES
 * @path /api/v1/auth
 */

/**
 * POST /api/v1/auth/register
 * @description Register a new user
 * @body {string} email - User email
 * @body {string} password - At least 6 characters
 * @body {string} fullName - User's full name
 * @returns {object} User object and JWT tokens
 */
router.post('/register', validateBody(userCreateSchema), authController.register);

/**
 * POST /api/v1/auth/login
 * @description Login user and receive JWT tokens
 * @body {string} email - User email
 * @body {string} password - User password
 * @returns {object} User object and JWT tokens
 */
router.post('/login', validateBody(loginSchema), authController.login);

/**
 * POST /api/v1/auth/refresh
 * @description Refresh access token using refresh token
 * @body {string} refreshToken - Valid refresh token
 * @returns {object} New access token
 */
router.post('/refresh', authController.refresh);

/**
 * POST /api/v1/auth/logout
 * @description Logout user (invalidate refresh token)
 * @body {string} refreshToken - Refresh token to invalidate
 * @returns {object} Success message
 */
router.post('/logout', authController.logout);

/**
 * GET /api/v1/auth/me
 * @description Get current authenticated user
 * @auth Required - Bearer token in header
 * @returns {object} Current user object
 */
router.get('/me', authenticate, authController.getCurrentUser);

/**
 * POST /api/v1/auth/verify-password
 * @description Verify current password before sensitive actions
 * @auth Required
 */
router.post('/verify-password', authenticate, authController.verifyPassword);

/**
 * PUT /api/v1/auth/profile
 * @description Update user profile (username, email, password, age, company)
 * @auth Required
 */
router.put('/profile', authenticate, validateBody(updateProfileSchema), authController.updateProfile);

/**
 * POST /api/v1/auth/forgot-password
 * @description Request a password reset token
 */
router.post('/forgot-password', validateBody(forgotPasswordSchema), authController.forgotPassword);

/**
 * POST /api/v1/auth/reset-password
 * @description Reset password with valid reset token
 */
router.post('/reset-password', validateBody(resetPasswordSchema), authController.resetPassword);

module.exports = router;
