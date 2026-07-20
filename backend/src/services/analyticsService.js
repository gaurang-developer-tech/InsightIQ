const prisma = require('../utils/prisma');
const logger = require('../config/logger');
const axios = require('axios');

// Grab the URL from the environment, or default to localhost for development
const rawPythonUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

// Strip any accidental trailing slashes to prevent broken paths like .com//api
const PYTHON_SERVICE_URL = rawPythonUrl.replace(/\/$/, '');

/**
 * ANALYTICS SERVICE
 * ─────────────────
 * All analytics queries against PostgreSQL via Prisma.
 * Supports optional datasetId, date range, region, and category filters.
 *
 * Design decisions:
 *  - Every function accepts a `filters` object (all optional).
 *  - Date filtering is applied at the SalesData level for accurate aggregation.
 *  - Cached results (Forecast, BusinessInsight, CorrelationMatrix) are served
 *    directly from their tables — no re-computation per request.
 */

// ─────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────

/**
 * Build a Prisma `where` clause for SalesData from common filters.
 * @param {object} filters
 * @returns {object} Prisma where object
 */
const buildSalesWhere = (filters = {}) => {
  const where = {};

  if (filters.datasetId) {
    where.datasetId = filters.datasetId;
  }

  if (filters.startDate || filters.endDate) {
    where.date = {};
    if (filters.startDate) where.date.gte = new Date(filters.startDate);
    if (filters.endDate) where.date.lte = new Date(filters.endDate);
  }

  if (filters.region) {
    where.region = { contains: filters.region, mode: 'insensitive' };
  }

  if (filters.category) {
    where.productCategory = { contains: filters.category, mode: 'insensitive' };
  }

  return where;
};

// ─────────────────────────────────────────────────────────
// KPI Metrics
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/kpi
 * Top-line business metrics for the dashboard header.
 */
const getKPIMetrics = async (filters = {}) => {
  const where = buildSalesWhere(filters);

  const [aggregate, orderCount, uniqueCustomers, uniqueRegions] = await Promise.all([
    prisma.salesData.aggregate({
      _sum: { amount: true, profit: true },
      _avg: { amount: true },
      where,
    }),
    prisma.salesData.count({ where }),
    prisma.salesData.groupBy({ by: ['customerId'], where }).then((r) => r.length),
    prisma.salesData.groupBy({ by: ['region'], where }).then((r) => r.length),
  ]);

  const totalRevenue = parseFloat(aggregate._sum.amount || 0);
  const totalProfit = parseFloat(aggregate._sum.profit || 0);
  const avgOrderValue = parseFloat(aggregate._avg.amount || 0);
  const profitMarginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  return {
    totalRevenue,
    totalProfit,
    totalOrders: orderCount,
    avgOrderValue,
    uniqueCustomers,
    uniqueRegions,
    profitMarginPct: parseFloat(profitMarginPct.toFixed(2)),
  };
};

// ─────────────────────────────────────────────────────────
// Revenue by Region
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/revenue
 * Revenue grouped by region — drives the pie/donut chart.
 */
const getRevenueByRegion = async (filters = {}) => {
  const where = buildSalesWhere(filters);

  const result = await prisma.salesData.groupBy({
    by: ['region'],
    _sum: { amount: true, profit: true },
    _count: { id: true },
    where,
    orderBy: { _sum: { amount: 'desc' } },
  });

  const totalRevenue = result.reduce((s, r) => s + parseFloat(r._sum.amount || 0), 0);

  return result.map((row) => {
    const revenue = parseFloat(row._sum.amount || 0);
    return {
      name: row.region,
      value: revenue,
      profit: parseFloat(row._sum.profit || 0),
      orders: row._count.id,
      sharePercent: totalRevenue > 0 ? parseFloat(((revenue / totalRevenue) * 100).toFixed(2)) : 0,
    };
  });
};

// ─────────────────────────────────────────────────────────
// Revenue Trends
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/trends
 * Revenue over time. Granularity: daily | monthly | yearly.
 * Uses raw SQL aggregation via $queryRaw for date truncation.
 */
const getRevenueTrends = async (filters = {}) => {
  const where = buildSalesWhere(filters);
  const granularity = filters.granularity || 'monthly';

  // We use Prisma's groupBy + post-process for granularity
  // For monthly/yearly we truncate the date in application code
  const result = await prisma.salesData.findMany({
    where,
    select: { date: true, amount: true, profit: true },
    orderBy: { date: 'asc' },
  });

  // Group by the requested granularity
  const grouped = {};
  for (const row of result) {
    let key;
    const d = new Date(row.date);
    if (granularity === 'daily') {
      key = d.toISOString().split('T')[0];
    } else if (granularity === 'monthly') {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    } else {
      key = String(d.getFullYear());
    }

    if (!grouped[key]) {
      grouped[key] = { date: key, revenue: 0, profit: 0, orders: 0 };
    }
    grouped[key].revenue += parseFloat(row.amount || 0);
    grouped[key].profit += parseFloat(row.profit || 0);
    grouped[key].orders += 1;
  }

  return Object.values(grouped)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row) => ({
      ...row,
      revenue: parseFloat(row.revenue.toFixed(2)),
      profit: parseFloat(row.profit.toFixed(2)),
    }));
};

// ─────────────────────────────────────────────────────────
// Sales by Category
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/products
 * Revenue grouped by product category — drives the bar chart.
 */
const getSalesByCategory = async (filters = {}) => {
  const where = buildSalesWhere(filters);

  const result = await prisma.salesData.groupBy({
    by: ['productCategory'],
    _sum: { amount: true, profit: true, quantity: true },
    _count: { id: true },
    where,
    orderBy: { _sum: { amount: 'desc' } },
  });

  return result.map((row) => ({
    category: row.productCategory,
    total_sales: parseFloat(row._sum.amount || 0),
    total_profit: parseFloat(row._sum.profit || 0),
    total_quantity: row._sum.quantity || 0,
    order_count: row._count.id,
  }));
};

// ─────────────────────────────────────────────────────────
// Top Products
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/top-products
 * Top N products by revenue (uses productName or subCategory fallback).
 */
const getTopProducts = async (filters = {}, limit = 10) => {
  const where = buildSalesWhere(filters);

  // Try by productName first, fall back to subCategory
  const byProduct = await prisma.salesData.groupBy({
    by: ['productName'],
    _sum: { amount: true, profit: true },
    _count: { id: true },
    where: { ...where, productName: { not: null } },
    orderBy: { _sum: { amount: 'desc' } },
    take: limit,
  });

  if (byProduct.length > 0) {
    return byProduct.map((row) => ({
      name: row.productName,
      revenue: parseFloat(row._sum.amount || 0),
      profit: parseFloat(row._sum.profit || 0),
      orders: row._count.id,
    }));
  }

  // Fallback to subCategory
  const bySubCat = await prisma.salesData.groupBy({
    by: ['subCategory'],
    _sum: { amount: true, profit: true },
    _count: { id: true },
    where: { ...where, subCategory: { not: null } },
    orderBy: { _sum: { amount: 'desc' } },
    take: limit,
  });

  return bySubCat.map((row) => ({
    name: row.subCategory,
    revenue: parseFloat(row._sum.amount || 0),
    profit: parseFloat(row._sum.profit || 0),
    orders: row._count.id,
  }));
};

// ─────────────────────────────────────────────────────────
// System Metrics
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/metrics
 * System-wide operational metrics.
 */
const getSystemMetrics = async () => {
  const [totalDatasets, completedDatasets, totalRecords, revenue] = await Promise.all([
    prisma.dataset.count({ where: { deletedAt: null } }),
    prisma.dataset.count({ where: { status: 'COMPLETED', deletedAt: null } }),
    prisma.salesData.count(),
    prisma.salesData.aggregate({ _sum: { amount: true } }),
  ]);

  return {
    totalDatasets,
    completedDatasets,
    processingRate: totalDatasets > 0
      ? parseFloat(((completedDatasets / totalDatasets) * 100).toFixed(1))
      : 0,
    totalRecords,
    totalRevenue: parseFloat(revenue._sum.amount || 0),
  };
};

// ─────────────────────────────────────────────────────────
// Forecasts (from cache)
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/forecast
 * Returns the most recent forecast for a dataset from the DB cache.
 */
const getForecast = async (datasetId, horizon = 90) => {
  const where = {};
  if (datasetId) where.datasetId = datasetId;
  where.horizon = horizon;

  const forecast = await prisma.forecast.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });

  return forecast;
};

// ─────────────────────────────────────────────────────────
// Correlation Matrix (from cache)
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/correlation
 * Returns the most recent correlation matrix for a dataset.
 */
const getCorrelationMatrix = async (datasetId) => {
  const where = datasetId ? { datasetId } : {};

  return prisma.correlationMatrix.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });
};

// ─────────────────────────────────────────────────────────
// Column Stats (from cache)
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/columns
 * Returns column-level profiling stats for a dataset.
 */
const getColumnStats = async (datasetId) => {
  if (!datasetId) {
    // Return stats for the most recently completed dataset
    const latest = await prisma.dataset.findFirst({
      where: { status: 'COMPLETED', deletedAt: null },
      orderBy: { processedAt: 'desc' },
    });
    if (!latest) return [];
    return prisma.columnStat.findMany({ where: { datasetId: latest.id } });
  }

  return prisma.columnStat.findMany({
    where: { datasetId },
    orderBy: { columnName: 'asc' },
  });
};

// ─────────────────────────────────────────────────────────
// Customer Segments (from cache)
// ─────────────────────────────────────────────────────────

/**
 * GET /api/v1/analytics/segments
 * Returns customer segmentation insight from cache.
 */
const getCustomerSegments = async (datasetId) => {
  const where = { insightType: 'CUSTOMER_SEGMENTS' };
  if (datasetId) where.datasetId = datasetId;

  return prisma.businessInsight.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });
};

// ─────────────────────────────────────────────────────────
// Natural Language Analytics
// ─────────────────────────────────────────────────────────

/**
 * Sends a natural language question to the Python service to be translated to SQL and executed.
 * @param {string} datasetId
 * @param {string} question
 * @returns {object} { query, data, explanation, chartType }
 */
const askNaturalLanguage = async (datasetId, userId, question) => {
  try {
    // Fetch dataset schema (mocked or from DB)
    const dataset = await prisma.dataset.findUnique({
      where: { id: datasetId },
      include: { dataProfile: true },
    });

    const response = await axios.post(`${PYTHON_SERVICE_URL}/ask`, {
      datasetId,
      question
    });

    return response.data;
  } catch (error) {
    logger.error('Error proxying to Python NLP endpoint:', error.message);
    if (error.response && error.response.data) {
      throw new Error(error.response.data.detail || 'Failed to process natural language query.');
    }
    throw error;
  }
};

/**
 * Sends a scenario simulation request to the Python service.
 * @param {string} datasetId
 * @param {object} params
 * @returns {object} { baseline, simulated, deltas, explanation }
 */
const runScenario = async (datasetId, params) => {
  try {
    const response = await axios.post(`${PYTHON_SERVICE_URL}/scenario`, {
      datasetId,
      ...params
    });
    return response.data;
  } catch (error) {
    logger.error('Error proxying to Python scenario endpoint:', error.message);
    if (error.response) {
      throw new Error(`Python service error: ${error.response.data.detail || error.message}`);
    }
    throw error;
  }
};

module.exports = {
  getKPIMetrics,
  getRevenueByRegion,
  getRevenueTrends,
  getSalesByCategory,
  getTopProducts,
  getSystemMetrics,
  getForecast,
  getCorrelationMatrix,
  getColumnStats,
  getCustomerSegments,
  askNaturalLanguage,
  runScenario,
  buildSalesWhere,
};
