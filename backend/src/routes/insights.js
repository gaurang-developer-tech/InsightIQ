const express = require('express');
const insightsController = require('../controllers/insightsController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * INSIGHTS ROUTES
 * @path /api/v1/insights
 *
 * Business insights are pre-computed during dataset ETL and cached in
 * the BusinessInsight table. These endpoints serve that cache.
 */

/**
 * GET /api/v1/insights/:datasetId
 * @description All insight types for a dataset, grouped by InsightType enum
 * @auth Required
 * @param {string} datasetId - Dataset ID
 * @returns { insights: { TOP_PRODUCTS: {data, generatedAt}, GROWTH_RATE: ..., ... } }
 */
router.get('/:datasetId', authenticate, insightsController.getInsights);

/**
 * GET /api/v1/insights/:datasetId/:insightType
 * @description Single insight type for a dataset
 * @auth Required
 * @param {string} datasetId   - Dataset ID
 * @param {string} insightType - One of: TOP_PRODUCTS, GROWTH_RATE, REGIONAL_PERF,
 *                               CUSTOMER_SEGMENTS, PROFIT_MARGINS, DISCOUNT_IMPACT,
 *                               SEASONAL_PATTERNS, BOTTOM_PRODUCTS
 * @returns { insightType, data, generatedAt }
 */
router.get('/:datasetId/:insightType', authenticate, insightsController.getInsightByType);

/**
 * POST /api/v1/insights/:datasetId/regenerate
 * @description Trigger async reprocessing of dataset to refresh all insights
 * @auth Required
 * @param {string} datasetId - Dataset ID
 * @returns 202 Accepted — poll /api/v1/datasets/:datasetId for status updates
 */
router.post('/:datasetId/regenerate', authenticate, insightsController.regenerateInsights);

module.exports = router;
