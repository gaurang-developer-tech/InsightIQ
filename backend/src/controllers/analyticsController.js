const analyticsService = require('../services/analyticsService');
const datasetService = require('../services/datasetService');
const { validate, analyticsFilterSchema, forecastQuerySchema } = require('../utils/validators');
const logger = require('../config/logger');
const prisma = require('../utils/prisma');



/**
 * ANALYTICS CONTROLLER
 * ────────────────────
 * All endpoints support optional query params:
 *   datasetId, startDate, endDate, region, category, granularity, limit
 */

// ─────────────────────────────────────────────────────────
// Helper — parse and validate query filters
// ─────────────────────────────────────────────────────────
const parseFilters = (req) => ({
  ...validate(req.query, analyticsFilterSchema),
  userId: req.userId,
});

// ─────────────────────────────────────────────────────────
// KPI Metrics
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/kpi
 * @description Top-line KPIs: total revenue, profit, orders, avg order value, etc.
 * @auth Required
 */
const getKPIMetrics = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const data = await analyticsService.getKPIMetrics(filters);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Revenue by Region
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/revenue
 * @description Revenue grouped by region (pie/donut chart data)
 * @auth Required
 */
const getRevenueByRegion = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const data = await analyticsService.getRevenueByRegion(filters);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Revenue Trends
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/trends
 * @description Revenue over time (line chart data)
 * @query granularity - daily | monthly | yearly
 * @auth Required
 */
const getRevenueTrends = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const data = await analyticsService.getRevenueTrends(filters);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Sales by Category
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/products
 * @description Revenue grouped by product category (bar chart data)
 * @auth Required
 */
const getSalesByProduct = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const data = await analyticsService.getSalesByCategory(filters);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Top Products
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/top-products
 * @description Top N products/sub-categories by revenue
 * @query limit - number of results (default 10, max 100)
 * @auth Required
 */
const getTopProducts = async (req, res, next) => {
  try {
    const filters = parseFilters(req);
    const data = await analyticsService.getTopProducts(filters, filters.limit || 10);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// System Metrics
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/metrics
 * @description Operational system metrics (dataset counts, record counts, etc.)
 * @auth Required
 */
const getSystemMetrics = async (req, res, next) => {
  try {
    const data = await analyticsService.getSystemMetrics(req.userId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Forecast
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/forecast
 * @description Retrieves stored forecast from DB (generated during upload)
 * @query datasetId - filter by dataset (optional)
 * @query horizon   - 30 | 60 | 90 (default 90)
 * @auth Required
 */
const getForecast = async (req, res, next) => {
  try {
    const { datasetId, horizon } = validate(req.query, forecastQuerySchema);
    const data = await analyticsService.getForecast(datasetId, horizon, req.userId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Correlation Matrix
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/correlation
 * @description Pearson correlation matrix for numeric columns
 * @query datasetId - filter by dataset (optional)
 * @auth Required
 */
const getCorrelationMatrix = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    const data = await analyticsService.getCorrelationMatrix(datasetId, req.userId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Column Statistics
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/columns
 * @description Per-column profiling statistics
 * @query datasetId - filter by dataset (optional, defaults to latest)
 * @auth Required
 */
const getColumnStats = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    const data = await analyticsService.getColumnStats(datasetId, req.userId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Customer Segments
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/segments
 * @description Customer segmentation (spend buckets)
 * @query datasetId - filter by dataset (optional)
 * @auth Required
 */
const getCustomerSegments = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    const data = await analyticsService.getCustomerSegments(datasetId, req.userId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Natural Language Analytics
// ─────────────────────────────────────────────────────────

/**
 * POST /api/v1/analytics/ask
 * @description Translates natural language to SQL and returns insights
 * @body { datasetId, question }
 * @auth Required
 */
const askNaturalLanguage = async (req, res, next) => {
  try {
    const { datasetId, question } = req.body;
    if (!datasetId || !question) {
      return res.status(400).json({ success: false, message: 'datasetId and question are required' });
    }
    
    
    const data = await analyticsService.askNaturalLanguage(datasetId, req.userId, question);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};


// ─────────────────────────────────────────────────────────
// What-If Scenario Analysis
// ──────────────────────────────────────────────

/**
 * POST /api/v1/analytics/scenario
 * @description Runs a what-if scenario on the dataset
 * @body { datasetId, price_adjustment_pct, discount_adjustment_pct, advertising_spend_increase, demand_elasticity }
 * @auth Required
 */
const runScenario = async (req, res, next) => {
  try {
    const { datasetId, ...params } = req.body;
    if (!datasetId) {
      return res.status(400).json({ success: false, message: 'datasetId is required' });
    }
    
    const data = await analyticsService.runScenario(datasetId, params);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// System Analytics (Correlation + Column Stats combined)
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/system
 * @description Retrieves both column statistics and correlation matrix for the dataset
 * @query datasetId - filter by dataset (required)
 * @auth Required
 */
const getSystemAnalytics = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    if (!datasetId) {
      return res.status(400).json({ success: false, message: 'datasetId is required' });
    }
    
    // Run both queries concurrently
    const [columnStats, correlationMatrix] = await Promise.all([
      analyticsService.getColumnStats(datasetId, req.userId),
      analyticsService.getCorrelationMatrix(datasetId, req.userId)
    ]);

    res.json({ 
      success: true, 
      data: { columnStats, correlationMatrix } 
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────
// Executive PDF Report
// ─────────────────────────────────────────────────────────
const generateReport = async (req, res, next) => {
  try {
    const { datasetId, datasetName } = req.query;
    if (!datasetId) {
      return res.status(400).json({ success: false, message: 'datasetId is required' });
    }

    // Verify ownership & load dataset metadata
    const dataset = await datasetService.getDataset(datasetId, req.userId);
    const user = await prisma.user.findUnique({ where: { id: req.userId } });

    const userName = user?.fullName || 'InsightIQ Analyst';
    const companyName = user?.company || 'InsightIQ Enterprise';
    const fileName = dataset?.fileName || 'dataset.csv';
    const resolvedDatasetName =
      datasetName && datasetName !== 'Sales Dataset'
        ? datasetName
        : dataset?.name || 'Sales Dataset';

    const rawPythonUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';
    const pythonUrl = rawPythonUrl.replace(/\/$/, '');
    const qs = new URLSearchParams({
      datasetId,
      datasetName: resolvedDatasetName,
      userName,
      companyName,
      fileName,
    }).toString();

    const fetch = (await import('node-fetch')).default;

    // Retry transient 502/503/504/network errors to tolerate Render cold starts
    let pyRes = null;
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        pyRes = await fetch(`${pythonUrl}/generate-report?${qs}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(90000),
        });
        if (pyRes.ok || ![502, 503, 504].includes(pyRes.status)) {
          break;
        }
        lastError = new Error(`Python service returned HTTP ${pyRes.status}`);
      } catch (err) {
        lastError = err;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }

    if (!pyRes) {
      logger.error('Python report generation unreachable:', lastError?.message);
      return res.status(503).json({
        success: false,
        message: 'Report engine is waking up or temporarily unavailable. Please try again in a few seconds.',
      });
    }

    if (!pyRes.ok) {
      const errText = await pyRes.text();
      logger.error('Python report generation failed:', errText);
      const safeStatus = pyRes.status === 429 ? 503 : pyRes.status;
      return res.status(safeStatus).json({
        success: false,
        message: `Report generation failed: ${errText.slice(0, 300)}`,
      });
    }

    const contentDisposition =
      pyRes.headers.get('content-disposition') ||
      'attachment; filename="insightiq_report.pdf"';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', contentDisposition);

    // Stream PDF bytes directly to client
    pyRes.body.pipe(res);
  } catch (error) {
    logger.error('generateReport controller error:', error);
    next(error);
  }
};

module.exports = {
  getKPIMetrics,
  getRevenueByRegion,
  getRevenueTrends,
  getSalesByProduct,
  getTopProducts,
  getSystemMetrics,
  getForecast,
  getCorrelationMatrix,
  getColumnStats,
  getCustomerSegments,
  askNaturalLanguage,
  getSystemAnalytics,
  runScenario,
  generateReport,
};
