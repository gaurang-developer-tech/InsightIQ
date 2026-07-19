const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

/**
 * USER ROUTES
 * @path /api/v1/users
 */

/**
 * GET /api/v1/users/:userId
 * @description Get user profile by ID
 * @auth Required
 * @param {string} userId - User ID
 * @returns {object} User profile
 */
router.get('/:userId', authenticate, userController.getProfile);

/**
 * PUT /api/v1/users/:userId
 * @description Update user profile
 * @auth Required
 * @param {string} userId - User ID
 * @body {string} fullName - Updated full name (optional)
 * @returns {object} Updated user profile
 */
router.put('/:userId', authenticate, userController.updateProfile);

/**
 * GET /api/v1/users
 * @description List all users (Admin only)
 * @auth Required - Admin role
 * @query {number} skip - Pagination skip
 * @query {number} take - Pagination limit
 * @returns {array} Array of users with pagination info
 */
router.get('/', authenticate, authorize('ADMIN'), userController.listUsers);

/**
 * PUT /api/v1/users/:userId/role
 * @description Update user role (Admin only)
 * @auth Required - Admin role
 * @param {string} userId - User ID to update
 * @body {string} role - New role (ANALYST, ADMIN, VIEWER)
 * @returns {object} Updated user
 */
router.put('/:userId/role', authenticate, authorize('ADMIN'), userController.updateRole);

/**
 * DELETE /api/v1/users/:userId
 * @description Deactivate user (Admin only)
 * @auth Required - Admin role
 * @param {string} userId - User ID to deactivate
 * @returns {object} Success message
 */
router.delete('/:userId', authenticate, authorize('ADMIN'), userController.deactivateUser);

module.exports = router;
