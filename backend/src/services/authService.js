const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');
const { generateAccessToken, generateRefreshToken } = require('../utils/jwt');
const {
  AuthenticationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} = require('../utils/errors');
const logger = require('../config/logger');

const DEMO_EMAIL = 'demo@insightiq.ai';
const RESET_SECRET_BASE = process.env.JWT_SECRET || 'dev_secret_key';

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const getResetSigningKey = (passwordHash) =>
  `${RESET_SECRET_BASE}:reset:${String(passwordHash || '').slice(-12)}`;

/**
 * AUTHENTICATION SERVICE
 * Handles user registration, login, password reset, and token management
 */

/**
 * Register a new user
 * @param {string} email - User email
 * @param {string} password - User password
 * @param {string} fullName - User's full name
 * @returns {object} User object and tokens
 */
const register = async (email, password, fullName, company, jobRole) => {
  const cleanEmail = normalizeEmail(email);

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });

  if (existingUser) {
    throw new ConflictError('Email already in use');
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create user
  const user = await prisma.user.create({
    data: {
      email: cleanEmail,
      password: hashedPassword,
      fullName: fullName.trim(),
      company: company ? company.trim() : null,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      company: true,
      age: true,
      createdAt: true,
    },
  });

  // Generate tokens
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  // Store refresh token in DB
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
  });

  logger.info(`User registered: ${cleanEmail}`);

  return {
    user,
    accessToken,
    refreshToken,
  };
};

/**
 * Login user
 * @param {string} email - User email
 * @param {string} password - User password
 * @returns {object} User object and tokens
 */
const login = async (email, password) => {
  const cleanEmail = normalizeEmail(email);

  // Find user
  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });

  if (!user || !user.isActive) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    throw new AuthenticationError('Invalid email or password');
  }

  // Generate tokens
  const accessToken = generateAccessToken(user.id);
  const refreshToken = generateRefreshToken(user.id);

  // Store refresh token in DB
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { updatedAt: new Date() },
  });

  logger.info(`User logged in: ${cleanEmail}`);

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      company: user.company,
      age: user.age,
    },
    accessToken,
    refreshToken,
  };
};

/**
 * Refresh access token
 * @param {string} refreshToken - Refresh token
 * @returns {object} New access token
 */
const refreshAccessToken = async (refreshToken) => {
  // Find refresh token in DB
  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
  });

  if (!storedToken || storedToken.expiresAt < new Date()) {
    throw new AuthenticationError('Invalid or expired refresh token');
  }

  // Generate new access token
  const newAccessToken = generateAccessToken(storedToken.userId);

  return { accessToken: newAccessToken };
};

/**
 * Logout user
 * @param {string} refreshToken - Refresh token to invalidate
 */
const logout = async (refreshToken) => {
  await prisma.refreshToken.delete({
    where: { token: refreshToken },
  }).catch(() => {}); // Ignore if token doesn't exist

  logger.info('User logged out');
};

const verifyPassword = async (userId, password) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User not found');
  const isValid = await bcrypt.compare(password, user.password);
  return isValid;
};

const updateProfile = async (userId, data) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('User not found');

  const updateData = {};
  if (data.fullName) updateData.fullName = data.fullName.trim();
  if (data.email) updateData.email = normalizeEmail(data.email);
  if (data.age !== undefined) {
    updateData.age = data.age === '' || data.age === null ? null : parseInt(data.age, 10);
  }
  if (data.company !== undefined) updateData.company = data.company;

  if (data.password) {
    updateData.password = await bcrypt.hash(data.password, 10);
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      age: true,
      company: true,
    },
  });

  return updatedUser;
};

/**
 * Request a token-based password reset.
 * Blocks resets for the shared demo account and returns the token in non-production
 * environments because SMTP is not configured.
 */
const requestPasswordReset = async (email) => {
  const cleanEmail = normalizeEmail(email);

  if (cleanEmail === DEMO_EMAIL) {
    throw new ValidationError(
      'Password resets are disabled for the shared demo account. Use demo@insightiq.ai / Demo@1234 to sign in.'
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
  });

  if (!user || !user.isActive) {
    return {
      sent: true,
      message: 'If an active account matches that email, a password reset token has been generated.',
    };
  }

  const resetToken = jwt.sign(
    { userId: user.id, purpose: 'password-reset' },
    getResetSigningKey(user.password),
    { expiresIn: '15m' }
  );

  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    logger.info(`[DEV] Password reset token generated for ${cleanEmail}: ${resetToken}`);
  } else {
    logger.info(`Password reset requested for ${cleanEmail}`);
  }

  return {
    sent: true,
    message: isDev
      ? 'Reset token generated (dev mode). Paste the token below to set a new password.'
      : 'If an active account matches that email, a password reset token has been issued.',
    ...(isDev ? { resetToken, expiresInMinutes: 15 } : {}),
  };
};

/**
 * Reset password using a valid reset token.
 */
const resetPassword = async (token, newPassword) => {
  const decodedUnverified = jwt.decode(token);
  if (!decodedUnverified || !decodedUnverified.userId || decodedUnverified.purpose !== 'password-reset') {
    throw new AuthenticationError('Invalid or expired password reset token');
  }

  const user = await prisma.user.findUnique({
    where: { id: decodedUnverified.userId },
  });

  if (!user || !user.isActive) {
    throw new AuthenticationError('Invalid or expired password reset token');
  }

  if (normalizeEmail(user.email) === DEMO_EMAIL) {
    throw new ValidationError(
      'Password resets are disabled for the shared demo account. Use demo@insightiq.ai / Demo@1234 to sign in.'
    );
  }

  try {
    const verified = jwt.verify(token, getResetSigningKey(user.password));
    if (verified.purpose !== 'password-reset') {
      throw new Error('Invalid token purpose');
    }
  } catch {
    throw new AuthenticationError('Invalid or expired password reset token');
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    }),
    prisma.refreshToken.deleteMany({
      where: { userId: user.id },
    }),
  ]);

  logger.info(`Password reset completed for user: ${user.email}`);
  return { reset: true };
};

module.exports = {
  register,
  login,
  refreshAccessToken,
  logout,
  verifyPassword,
  updateProfile,
  requestPasswordReset,
  resetPassword,
};
