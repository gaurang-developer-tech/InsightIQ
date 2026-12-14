require('dotenv').config();
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const logger = require('./config/logger');
const errorHandler = require('./middleware/errorHandler');
const requestLogger = require('./middleware/logging');
const routes = require('./routes');
const datasetController = require('./controllers/datasetController');
const { authenticate } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

app.set('trust proxy', 1);

/**
 * ============================================
 * MIDDLEWARE SETUP
 * ============================================
 */

const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const EXPLICIT_ALLOWED_ORIGINS = new Set([
  'https://insight-iq-lac.vercel.app',
  'https://insightiq-frontend.vercel.app',
  ...configuredOrigins,
]);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (EXPLICIT_ALLOWED_ORIGINS.has(origin)) return true;

  try {
    const parsed = new URL(origin);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return true;
    }
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    const err = new Error(`Origin ${origin} not allowed by CORS`);
    err.statusCode = 403;
    return callback(err);
  },
  credentials: true,
  optionsSuccessStatus: 204,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
};

// MUST BE FIRST MIDDLEWARE
app.use(cors(corsOptions));

// Explicitly respond 200 OK to all preflight OPTIONS requests across all paths
app.options('*', cors(corsOptions));

// Health check route for production verification
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Security middleware
app.use(helmet());

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Allow parallel dashboard requests and shared demo usage without 429s
  skip: (req) => req.path === '/v1/health',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api/', limiter);



// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Request logging middleware
app.use(requestLogger);

/**
 * ============================================
 * ROUTES
 * ============================================
 */

// API v1 routes
app.use('/api/v1', routes);

// Compatibility aliases for sample dataset downloads
app.get('/api/datasets/samples', authenticate, datasetController.getSamples);
app.get('/api/datasets/samples/:filename', authenticate, datasetController.downloadSample);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
  });
});

/**
 * ============================================
 * ERROR HANDLING
 * ============================================
 */

// Global error handler (must be last)
app.use(errorHandler);

/**
 * ============================================
 * SERVER STARTUP
 * ============================================
 */

const server = app.listen(PORT, () => {
  logger.info(`Backend server started`);
  logger.info(`Environment: ${NODE_ENV}`);
  logger.info(`Server running on port ${PORT}`);
  logger.info(`API available at http://localhost:${PORT}/api/v1`);
});

/**
 * Graceful shutdown
 */
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

module.exports = app;
