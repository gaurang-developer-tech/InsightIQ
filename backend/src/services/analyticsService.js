const { Prisma } = require('@prisma/client');
const prisma = require('../utils/prisma');
const logger = require('../config/logger');
const axios = require('axios');

const rawPythonUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';
const PYTHON_SERVICE_URL = rawPythonUrl.replace(/\/$/, '');

/**
 * Build a Prisma `where` clause for SalesData from common filters.
 * Always scopes to the authenticated user's non-deleted datasets when userId is provided.
 */
const buildSalesWhere = (filters = {}) => {
  const where = {};

  if (filters.datasetId) {
    where.datasetId = filters.datasetId;
  }

  if (filters.userId) {
    where.dataset = {
      userId: filters.userId,
      deletedAt: null,
    };
  } else {
    where.dataset = {
      deletedAt: null,
    };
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

const pctDelta = (curr, prev) => {
  if (prev == null || prev === 0 || curr == null) return null;
  return parseFloat((((curr - prev) / Math.abs(prev)) * 100).toFixed(2));
};

/**
 * GET /api/v1/analytics/kpi
 */
const getKPIMetrics = async (filters = {}) => {
  const where = buildSalesWhere(filters);

  const [aggregate, orderCount, uniqueCustomers, uniqueRegions, monthly, yearly] = await Promise.all([
    prisma.salesData.aggregate({
      _sum: { amount: true, profit: true },
      _avg: { amount: true },
      where,
    }),
    prisma.salesData.count({ where }),
    prisma.salesData.groupBy({ by: ['customerId'], where }).then((r) => r.length),
    prisma.salesData.groupBy({ by: ['region'], where }).then((r) => r.length),
    getRevenueTrends({ ...filters, granularity: 'monthly' }),
    getRevenueTrends({ ...filters, granularity: 'yearly' }),
  ]);

  const totalRevenue = parseFloat(aggregate._sum.amount || 0);
  const totalProfit = parseFloat(aggregate._sum.profit || 0);
  const avgOrderValue = parseFloat(aggregate._avg.amount || 0);
  const profitMarginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  const momDeltas = [];
  for (let i = 1; i < monthly.length; i++) {
    const prev = monthly[i - 1].revenue;
    if (prev > 0) {
      momDeltas.push(((monthly[i].revenue - prev) / prev) * 100);
    }
  }
  const avgMomGrowthPct =
    momDeltas.length > 0
      ? parseFloat((momDeltas.reduce((a, b) => a + b, 0) / momDeltas.length).toFixed(2))
      : 0;

  const yoyDeltas = [];
  for (let i = 1; i < yearly.length; i++) {
    const prev = yearly[i - 1].revenue;
    if (prev > 0) {
      yoyDeltas.push(((yearly[i].revenue - prev) / prev) * 100);
    }
  }
  const avgYoyGrowthPct =
    yoyDeltas.length > 0
      ? parseFloat((yoyDeltas.reduce((a, b) => a + b, 0) / yoyDeltas.length).toFixed(2))
      : 0;

  const latest = monthly.length >= 2 ? monthly[monthly.length - 1] : null;
  const previous = monthly.length >= 2 ? monthly[monthly.length - 2] : null;

  const latestMomGrowthPct = latest && previous ? pctDelta(latest.revenue, previous.revenue) : 0;
  const revenueTrend = latest && previous ? pctDelta(latest.revenue, previous.revenue) : null;
  const profitTrend = latest && previous ? pctDelta(latest.profit, previous.profit) : null;
  const ordersTrend = latest && previous ? pctDelta(latest.orders, previous.orders) : null;

  return {
    totalRevenue,
    totalProfit,
    totalOrders: orderCount,
    avgOrderValue,
    uniqueCustomers,
    uniqueRegions,
    profitMarginPct: parseFloat(profitMarginPct.toFixed(2)),
    growth: avgMomGrowthPct,
    avgMomGrowthPct,
    latestMomGrowthPct,
    avgYoyGrowthPct,
    revenueTrend,
    profitTrend,
    ordersTrend,
  };
};

/**
 * GET /api/v1/analytics/revenue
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

/**
 * GET /api/v1/analytics/trends
 * Aggregates directly in PostgreSQL via DATE_TRUNC so large datasets never OOM Node.js.
 */
const getRevenueTrends = async (filters = {}) => {
  const granularity = filters.granularity || 'monthly';
  const truncUnit =
    granularity === 'daily' ? 'day' : granularity === 'yearly' ? 'year' : 'month';

  const conditions = [Prisma.sql`d."deletedAt" IS NULL`];
  if (filters.userId) {
    conditions.push(Prisma.sql`d."userId" = ${filters.userId}`);
  }
  if (filters.datasetId) {
    conditions.push(Prisma.sql`s."datasetId" = ${filters.datasetId}`);
  }
  if (filters.startDate) {
    conditions.push(Prisma.sql`s."date" >= ${new Date(filters.startDate)}`);
  }
  if (filters.endDate) {
    conditions.push(Prisma.sql`s."date" <= ${new Date(filters.endDate)}`);
  }
  if (filters.region) {
    conditions.push(Prisma.sql`s."region" ILIKE ${`%${filters.region}%`}`);
  }
  if (filters.category) {
    conditions.push(Prisma.sql`s."productCategory" ILIKE ${`%${filters.category}%`}`);
  }

  const whereSql = Prisma.join(conditions, ' AND ');
  const truncLiteral = Prisma.raw(`'${truncUnit}'`);

  const rows = await prisma.$queryRaw`
    SELECT
      DATE_TRUNC(${truncLiteral}, s."date") AS bucket,
      COALESCE(SUM(s."amount"), 0)::float8 AS revenue,
      COALESCE(SUM(s."profit"), 0)::float8 AS profit,
      COUNT(s."id")::int AS orders
    FROM "sales_data" s
    INNER JOIN "datasets" d ON d."id" = s."datasetId"
    WHERE ${whereSql}
    GROUP BY bucket
    ORDER BY bucket ASC
  `;

  return rows.map((row) => {
    const d = new Date(row.bucket);
    let dateLabel;
    if (granularity === 'daily') {
      dateLabel = d.toISOString().split('T')[0];
    } else if (granularity === 'yearly') {
      dateLabel = String(d.getUTCFullYear());
    } else {
      dateLabel = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    return {
      date: dateLabel,
      revenue: parseFloat(Number(row.revenue || 0).toFixed(2)),
      profit: parseFloat(Number(row.profit || 0).toFixed(2)),
      orders: Number(row.orders || 0),
    };
  });
};

/**
 * GET /api/v1/analytics/products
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

/**
 * GET /api/v1/analytics/top-products
 */
const getTopProducts = async (filters = {}, limit = 10) => {
  const where = buildSalesWhere(filters);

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

/**
 * GET /api/v1/analytics/metrics
 */
const getSystemMetrics = async (userId) => {
  const datasetWhere = { deletedAt: null, ...(userId ? { userId } : {}) };
  const salesWhere = { dataset: datasetWhere };

  const [totalDatasets, completedDatasets, totalRecords, revenue] = await Promise.all([
    prisma.dataset.count({ where: datasetWhere }),
    prisma.dataset.count({ where: { ...datasetWhere, status: 'COMPLETED' } }),
    prisma.salesData.count({ where: salesWhere }),
    prisma.salesData.aggregate({ _sum: { amount: true }, where: salesWhere }),
  ]);

  return {
    totalDatasets,
    completedDatasets,
    processingRate:
      totalDatasets > 0
        ? parseFloat(((completedDatasets / totalDatasets) * 100).toFixed(1))
        : 0,
    totalRecords,
    totalRevenue: parseFloat(revenue._sum.amount || 0),
  };
};

/**
 * GET /api/v1/analytics/forecast
 */
const getForecast = async (datasetId, horizon = 90, userId) => {
  const where = {
    horizon,
    dataset: { deletedAt: null, ...(userId ? { userId } : {}) },
  };
  if (datasetId) where.datasetId = datasetId;

  return prisma.forecast.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });
};

/**
 * GET /api/v1/analytics/correlation
 */
const getCorrelationMatrix = async (datasetId, userId) => {
  const where = {
    dataset: { deletedAt: null, ...(userId ? { userId } : {}) },
    ...(datasetId ? { datasetId } : {}),
  };

  return prisma.correlationMatrix.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });
};

/**
 * GET /api/v1/analytics/columns
 */
const getColumnStats = async (datasetId, userId) => {
  if (!datasetId) {
    const latest = await prisma.dataset.findFirst({
      where: {
        status: 'COMPLETED',
        deletedAt: null,
        ...(userId ? { userId } : {}),
      },
      orderBy: { processedAt: 'desc' },
    });
    if (!latest) return [];
    return prisma.columnStat.findMany({
      where: { datasetId: latest.id },
      orderBy: { columnName: 'asc' },
    });
  }

  return prisma.columnStat.findMany({
    where: {
      datasetId,
      dataset: { deletedAt: null, ...(userId ? { userId } : {}) },
    },
    orderBy: { columnName: 'asc' },
  });
};

/**
 * GET /api/v1/analytics/segments
 */
const getCustomerSegments = async (datasetId, userId) => {
  const where = {
    insightType: 'CUSTOMER_SEGMENTS',
    dataset: { deletedAt: null, ...(userId ? { userId } : {}) },
    ...(datasetId ? { datasetId } : {}),
  };

  const insight = await prisma.businessInsight.findFirst({
    where,
    orderBy: { generatedAt: 'desc' },
  });

  return insight?.data || { segments: [], totalCustomers: 0 };
};

/**
 * Natural Language Analytics
 */
const askNaturalLanguage = async (datasetId, userId, question) => {
  try {
    await prisma.dataset.findFirstOrThrow({
      where: { id: datasetId, userId, deletedAt: null },
    });

    const response = await axios.post(`${PYTHON_SERVICE_URL}/ask`, {
      datasetId,
      question,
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
 * Scenario simulation
 */
const runScenario = async (datasetId, params) => {
  try {
    const response = await axios.post(`${PYTHON_SERVICE_URL}/scenario`, {
      datasetId,
      ...params,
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
