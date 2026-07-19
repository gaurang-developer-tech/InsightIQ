const { AppError } = require('../utils/errors');
const logger = require('../config/logger');

/**
 * Express error handling middleware
 * Catches and formats all errors consistently
 */
const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle Prisma errors
  if (err.code === 'P2002') {
    error = new AppError(`Unique constraint failed on field: ${err.meta?.target?.[0]}`, 409);
  } else if (err.code === 'P2025') {
    error = new AppError('Record not found', 404);
  } else if (err.code?.startsWith('P')) {
    error = new AppError('Database error', 500);
  }

  // Handle validation errors
  if (err.errors && Array.isArray(err.errors)) {
    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message,
      errors: err.errors,
    });
  }

  const statusCode = error.statusCode || err.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Log error
  if (statusCode >= 500) {
    logger.error(`Server Error [${req.method} ${req.path}]:`, {
      error: err.message,
      stack: err.stack,
      userId: req.userId,
    });
  } else {
    logger.warn(`Client Error [${req.method} ${req.path}]: ${message}`, {
      userId: req.userId,
    });
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
