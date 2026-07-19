const userService = require('../services/userService');

/**
 * USER CONTROLLER
 * Handles user management endpoints
 */

/**
 * GET /api/v1/users/:userId
 * Get user profile
 */
const getProfile = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.userId);

    res.json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/users/:userId
 * Update user profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const user = await userService.updateUserProfile(req.params.userId, req.body);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/users
 * List all users (Admin only)
 */
const listUsers = async (req, res, next) => {
  try {
    const skip = parseInt(req.query.skip || 0);
    const take = parseInt(req.query.take || 10);

    const result = await userService.listUsers(skip, take);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/users/:userId/role
 * Update user role (Admin only)
 */
const updateRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const user = await userService.updateUserRole(req.params.userId, role);

    res.json({
      success: true,
      message: 'User role updated successfully',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/users/:userId
 * Deactivate user (Admin only)
 */
const deactivateUser = async (req, res, next) => {
  try {
    await userService.deactivateUser(req.params.userId);

    res.json({
      success: true,
      message: 'User deactivated successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  listUsers,
  updateRole,
  deactivateUser,
};
