const prisma = require('../utils/prisma');
const { NotFoundError } = require('../utils/errors');
const logger = require('../config/logger');

/**
 * USER SERVICE
 * Handles user profile management
 */

/**
 * Get user by ID
 * @param {string} userId - User ID
 * @returns {object} User object
 */
const getUserById = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new NotFoundError('User not found');
  }

  return user;
};

/**
 * Update user profile
 * @param {string} userId - User ID
 * @param {object} data - Update data
 * @returns {object} Updated user object
 */
const updateUserProfile = async (userId, data) => {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.fullName && { fullName: data.fullName }),
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  logger.info(`User profile updated: ${userId}`);

  return user;
};

/**
 * List all users (Admin only)
 * @param {number} skip - Number of records to skip
 * @param {number} take - Number of records to take
 * @returns {object} Array of users and total count
 */
const listUsers = async (skip = 0, take = 10) => {
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      skip,
      take,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count(),
  ]);

  return { users, total };
};

/**
 * Update user role (Admin only)
 * @param {string} userId - User ID to update
 * @param {string} role - New role
 * @returns {object} Updated user object
 */
const updateUserRole = async (userId, role) => {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { role },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      createdAt: true,
    },
  });

  logger.info(`User role updated: ${userId} -> ${role}`);

  return user;
};

/**
 * Deactivate user (Admin only)
 * @param {string} userId - User ID to deactivate
 */
const deactivateUser = async (userId) => {
  await prisma.user.update({
    where: { id: userId },
    data: { isActive: false },
  });

  logger.info(`User deactivated: ${userId}`);
};

module.exports = {
  getUserById,
  updateUserProfile,
  listUsers,
  updateUserRole,
  deactivateUser,
};
