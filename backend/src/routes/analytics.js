const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');
const { requireApiLimit } = require('../middleware/rateLimit');

const router = express.Router();

/**
 * ANALYTICS ROUTES
 * @path /api/v1/analytics
 *
 * All endpoints require JWT authentication.
 * All endpoints support optional query filters:
 *   ?datasetId=  &startDate=  &endDate=  &region=  &category=  &granularity=
 */

/**
 * GET /api/v1/analytics/kpi
 * @description Top-line KPI metrics for dashboard header cards
 * @returns { totalRevenue, totalProfit, totalOrders, avgOrderValue, uniqueCustomers, profitMarginPct }
 */
router.get('/kpi', authenticate, analyticsController.getKPIMetrics);

/**
 * GET /api/v1/analytics/revenue
 * @description Revenue grouped by region (pie/donut chart)
 * @returns [{ name, value, profit, orders, sharePercent }]
 */
router.get('/revenue', authenticate, analyticsController.getRevenueByRegion);

/**
 * GET /api/v1/analytics/trends
 * @description Revenue over time (line chart)
 * @query granularity - daily | monthly | yearly
 * @returns [{ date, revenue, profit, orders }]
 */
router.get('/trends', authenticate, analyticsController.getRevenueTrends);

/**
 * GET /api/v1/analytics/products
 * @description Revenue grouped by product category (bar chart)
 * @returns [{ category, total_sales, total_profit, total_quantity, order_count }]
 */
router.get('/products', authenticate, analyticsController.getSalesByProduct);

/**
 * GET /api/v1/analytics/top-products
 * @description Top N products by revenue
 * @query limit - number of results (default 10)
 * @returns [{ name, revenue, profit, orders }]
 */
router.get('/top-products', authenticate, analyticsController.getTopProducts);

/**
 * GET /api/v1/analytics/metrics
 * @description System-wide operational metrics
 * @returns { totalDatasets, completedDatasets, totalRecords, totalRevenue, processingRate }
 */
router.get('/metrics', authenticate, analyticsController.getSystemMetrics);

/**
 * GET /api/v1/analytics/system
 * @description Combined column stats and correlation matrix
 * @query datasetId
 * @returns { columnStats, correlationMatrix }
 */
router.get('/system', authenticate, analyticsController.getSystemAnalytics);

/**
 * GET /api/v1/analytics/forecast
 * @description Prophet/linear forecast from DB cache
 * @query horizon - 30 | 60 | 90 (default 90)
 * @returns { forecastData[], trend, mape, modelUsed }
 */
router.get('/forecast', authenticate, analyticsController.getForecast);

/**
 * GET /api/v1/analytics/correlation
 * @description Pearson correlation matrix for numeric columns
 * @returns { columns[], matrix[][] }
 */
router.get('/correlation', authenticate, analyticsController.getCorrelationMatrix);

/**
 * GET /api/v1/analytics/columns
 * @description Per-column profiling statistics
 * @query datasetId - optional, defaults to latest completed dataset
 * @returns [{ columnName, dtype, nullCount, nullPct, uniqueCount, meanVal, ... }]
 */
router.get('/columns', authenticate, analyticsController.getColumnStats);

/**
 * GET /api/v1/analytics/segments
 * @description Customer spend-bucket segmentation
 * @returns { segments[], totalCustomers, thresholds{} }
 */
router.get('/segments', authenticate, analyticsController.getCustomerSegments);

/**
 * POST /api/v1/analytics/ask
 * @description Natural Language Text-to-SQL querying
 * @body { datasetId, question }
 * @returns { query, data, explanation, chartType }
 */
/**
 * POST /api/v1/analytics/ask
 * @description Natural Language Text-to-SQL querying
 * @body { datasetId, question }
 * @returns { query, data, explanation, chartType }
 */
router.post('/ask', authenticate, requireApiLimit, analyticsController.askNaturalLanguage);

/**
 * POST /api/v1/analytics/scenario
 * @description Runs a what-if scenario simulation
 * @body { datasetId, ...params }
 * @returns { baseline, simulated, deltas, explanation }
 */
router.post('/scenario', authenticate, requireApiLimit, analyticsController.runScenario);

/**
 * POST /api/v1/analytics/report
 * @description Generates and streams a professional Executive Sales Summary PDF
 * @query datasetId - Pull data from existing DB dataset (optional if file provided)
 * @query datasetName - Friendly name for the report header
 * @returns PDF binary stream (application/pdf)
 */
router.post('/report', authenticate, requireApiLimit, analyticsController.generateReport);

module.exports = router;
