const express = require('express');
const prisma = require('../utils/prisma');
const authRoutes = require('./auth');
const userRoutes = require('./users');
const datasetRoutes = require('./datasets');
const analyticsRoutes = require('./analytics');
const uploadRoutes = require('./upload');
const insightsRoutes = require('./insights');
const decisionsRoutes = require('./decisions');

const router = express.Router();

/**
 * API VERSIONING
 * All routes are prefixed with /api/v1
 *
 * Registered routers:
 *   /api/v1/health
 *   /api/v1/auth
 *   /api/v1/users
 *   /api/v1/datasets
 *   /api/v1/upload
 *   /api/v1/analytics
 *   /api/v1/insights
 */

/**
 * GET /api/v1/health
 * Health check — no auth required
 */
router.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      message: 'InsightIQ Backend API is running',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      database: 'connected'
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'Service Unavailable',
      error: error.message
    });
  }
});

/**
 * POST /api/v1/auth/register
 * POST /api/v1/auth/login
 * POST /api/v1/auth/refresh
 * POST /api/v1/auth/logout
 * GET  /api/v1/auth/me
 */
router.use('/auth', authRoutes);

/**
 * GET    /api/v1/users/:userId
 * PUT    /api/v1/users/:userId
 * GET    /api/v1/users (admin)
 * PUT    /api/v1/users/:userId/role (admin)
 * DELETE /api/v1/users/:userId (admin)
 */
router.use('/users', userRoutes);

/**
 * POST   /api/v1/datasets
 * GET    /api/v1/datasets
 * GET    /api/v1/datasets/:datasetId
 * GET    /api/v1/datasets/:datasetId/preview
 * GET    /api/v1/datasets/:datasetId/versions
 * GET    /api/v1/datasets/:datasetId/stats
 * POST   /api/v1/datasets/:datasetId/reprocess
 * DELETE /api/v1/datasets/:datasetId
 */
router.use('/datasets', datasetRoutes);

/**
 * POST /api/v1/upload
 */
router.use('/upload', uploadRoutes);

/**
 * GET /api/v1/analytics/kpi
 * GET /api/v1/analytics/revenue
 * GET /api/v1/analytics/trends
 * GET /api/v1/analytics/products
 * GET /api/v1/analytics/top-products
 * GET /api/v1/analytics/metrics
 * GET /api/v1/analytics/forecast
 * GET /api/v1/analytics/correlation
 * GET /api/v1/analytics/columns
 * GET /api/v1/analytics/segments
 */
router.use('/analytics', analyticsRoutes);

/**
 * GET  /api/v1/insights/:datasetId
 * GET  /api/v1/insights/:datasetId/:insightType
 * POST /api/v1/insights/:datasetId/regenerate
 */
router.use('/insights', insightsRoutes);

/**
 * GET  /api/v1/decisions/timeline
 * GET  /api/v1/decisions/actions
 * PUT  /api/v1/decisions/actions/:id
 */
router.use('/decisions', decisionsRoutes);

module.exports = router;
