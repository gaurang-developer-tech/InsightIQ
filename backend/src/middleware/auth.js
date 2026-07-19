const { verifyAccessToken } = require('../utils/jwt');
const { AuthenticationError, AuthorizationError } = require('../utils/errors');
const prisma = require('../utils/prisma');
const logger = require('../config/logger');

/**
 * Middleware to authenticate JWT token
 * Extracts token from Authorization header and verifies it
 */
const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('Missing or invalid authorization header');
    }

    const token = authHeader.slice(7); // Remove "Bearer " prefix
    const decoded = verifyAccessToken(token);

    req.userId = decoded.userId;
    next();
  } catch (error) {
    logger.warn(`Authentication failed: ${error.message}`);
    next(error);
  }
};

/**
 * Middleware to authorize based on user role
 * @param {...string} allowedRoles - Allowed roles
 * @returns {Function} Express middleware
 */
const authorize = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.userId) {
        throw new AuthenticationError('User not authenticated');
      }

      const user = await prisma.user.findUnique({
        where: { id: req.userId },
      });

      if (!user) {
        throw new AuthenticationError('User not found');
      }

      if (!allowedRoles.includes(user.role)) {
        throw new AuthorizationError('User does not have permission to access this resource');
      }

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = {
  authenticate,
  authorize,
};
