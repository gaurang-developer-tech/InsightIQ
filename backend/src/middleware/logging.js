const logger = require('../config/logger');

/**
 * Middleware to log HTTP requests
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: `${duration}ms`,
      userId: req.userId || 'anonymous',
      userAgent: req.headers['user-agent'],
    };

    if (res.statusCode >= 400) {
      logger.warn(`HTTP Request`, logData);
    } else {
      logger.info(`HTTP Request`, logData);
    }
  });

  next();
};

module.exports = requestLogger;
