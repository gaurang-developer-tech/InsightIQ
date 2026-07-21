const authService = require('../services/authService');
const prisma = require('../utils/prisma');
const { validate, userCreateSchema, loginSchema } = require('../utils/validators');
const logger = require('../config/logger');

/**
 * AUTH CONTROLLER
 * Handles authentication endpoints
 */

/**
 * POST /api/v1/auth/register
 * Register a new user
 */
const register = async (req, res, next) => {
  try {
    const validatedData = validate(req.body, userCreateSchema);
    const result = await authService.register(
      validatedData.email,
      validatedData.password,
      validatedData.fullName,
      validatedData.company,
      validatedData.jobRole,
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: result.user,
        tokens: {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/login
 * Login user
 */
const login = async (req, res, next) => {
  try {
    const validatedData = validate(req.body, loginSchema);
    const result = await authService.login(validatedData.email, validatedData.password);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: result.user,
        tokens: {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/refresh
 * Refresh access token
 */
const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      throw new Error('Refresh token is required');
    }

    const result = await authService.refreshAccessToken(refreshToken);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        accessToken: result.accessToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/logout
 * Logout user
 */
const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await authService.logout(refreshToken);
    }

    res.json({
      success: true,
      message: 'Logout successful',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/auth/me
 * Get current user (requires auth)
 */
const getCurrentUser = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      data: { user },
    });
  } catch (error) {
    next(error);
  }
};

const verifyPassword = async (req, res, next) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ success: false, message: 'Password is required' });
    }
    const isValid = await authService.verifyPassword(req.user.id, password);
    res.json({ success: true, data: { isValid } });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { fullName, email, password, age, company } = req.body;
    const userId = req.userId || (req.user && req.user.id);
    const user = await authService.updateProfile(userId, { fullName, email, password, age, company });
    res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  getCurrentUser,
  verifyPassword,
  updateProfile,
};
