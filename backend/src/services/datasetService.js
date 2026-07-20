const prisma = require('../utils/prisma');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const { NotFoundError, AppError } = require('../utils/errors');
const logger = require('../config/logger');

// Grab the URL from the environment, or default to localhost for development
const rawPythonUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

// Strip any accidental trailing slashes to prevent broken paths like .com//api
const PYTHON_SERVICE_URL = rawPythonUrl.replace(/\/$/, '');

/**
 * DATASET SERVICE
 * ───────────────
 * Handles dataset lifecycle: creation, upload, ETL orchestration, and retrieval.
 *
 * ARCHITECTURAL DECISION — Python owns processing, Node.js owns persistence:
 *  - Python FastAPI returns a complete JSON payload (profile, stats, insights,
 *    forecasts, cleanedData) — it does NOT write to the DB.
 *  - This service receives that payload and writes everything to PostgreSQL
 *    via Prisma, using transactions where atomicity matters.
 *  - This keeps Python stateless and independently deployable.
 */

// ─────────────────────────────────────────────────────────
// Create dataset metadata
// ─────────────────────────────────────────────────────────

/**
 * Create a new Dataset record with PENDING status.
 * File details are added separately after upload.
 */
const createDataset = async (userId, data) => {
  const dataset = await prisma.dataset.create({
    data: {
      name: data.name,
      description: data.description || null,
      fileName: '',
      fileSize: 0,
      userId,
      status: 'PENDING',
    },
  });

  logger.info(`Dataset created: ${dataset.id} by user ${userId}`);
  return dataset;
};

// ─────────────────────────────────────────────────────────
// Retrieve datasets
// ─────────────────────────────────────────────────────────

const getDataset = async (datasetId, userId) => {
  const dataset = await prisma.dataset.findUnique({
    where: { id: datasetId },
    include: {
      dataProfile: true,
      validationIssues: { orderBy: { createdAt: 'desc' } },
      versions: { orderBy: { versionNumber: 'desc' } },
    },
  });

  if (!dataset) throw new NotFoundError('Dataset not found');
  if (dataset.userId !== userId) throw new AppError('Unauthorized to access this dataset', 403);

  return dataset;
};

const listDatasets = async (userId, skip = 0, take = 10) => {
  const [datasets, total] = await Promise.all([
    prisma.dataset.findMany({
      where: { userId, deletedAt: null },
      skip,
      take,
      include: { dataProfile: true },
      orderBy: { uploadedAt: 'desc' },
    }),
    prisma.dataset.count({ where: { userId, deletedAt: null } }),
  ]);

  return { datasets, total };
};

const getDatasetVersions = async (datasetId, userId) => {
  await getDataset(datasetId, userId); // auth check
  return prisma.datasetVersion.findMany({
    where: { datasetId },
    orderBy: { versionNumber: 'desc' },
  });
};

const getDatasetPreview = async (datasetId, userId) => {
  await getDataset(datasetId, userId);
  return prisma.salesData.findMany({
    where: { datasetId },
    take: 100,
    orderBy: { date: 'desc' },
  });
};

// ─────────────────────────────────────────────────────────
// Process dataset through Python service
// ─────────────────────────────────────────────────────────

/**
 * Full ETL pipeline orchestration.
 *
 * WORKFLOW:
 *  1. Update status → VALIDATING
 *  2. POST file to Python /process-csv
 *  3. On success, persist all returned data in order:
 *     a. DatasetVersion snapshot
 *     b. DataProfile + ColumnStat (in a transaction)
 *     c. SalesData batch insert (chunked, 1000 rows)
 *     d. ValidationIssue records
 *     e. Forecast records (30/60/90 day)
 *     f. BusinessInsight records
 *     g. CorrelationMatrix
 *  4. Update dataset → COMPLETED
 *  5. Audit log
 */
const processDataset = async (datasetId, filePath, userId) => {
  try {
    const dataset = await getDataset(datasetId, userId);

    // ── VALIDATING ──────────────────────────────────────────────────────────
    await prisma.dataset.update({
      where: { id: datasetId },
      data: { status: 'VALIDATING' },
    });

    logger.info(`Dataset ${datasetId}: sending to Python service at ${PYTHON_SERVICE_URL}`);

    // ── Call Python ──────────────────────────────────────────────────────────
    const formData = new FormData();
    formData.append('file', fs.createReadStream(filePath), path.basename(filePath));

    let pythonResponse;
    try {
      const response = await axios.post(
        `${PYTHON_SERVICE_URL}/process-csv`,
        formData,
        {
          headers: formData.getHeaders(),
          timeout: 300_000, // 5 min for large files
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        }
      );
      pythonResponse = response.data;
    } catch (axiosError) {
      const msg = axiosError.response?.data?.detail || axiosError.message;
      throw new AppError(`Python service error: ${msg}`, 502);
    }

    const {
      status,
      message,
      metrics,
      profile,
      statistics,
      forecasts,
      insights,
      validationIssues,
      cleanedData,
      columnMap,
    } = pythonResponse;

    if (status === 'error') {
      await prisma.dataset.update({
        where: { id: datasetId },
        data: { status: 'FAILED' },
      });
      throw new AppError(message || 'Python processing failed', 422);
    }

    logger.info(
      `Dataset ${datasetId}: Python returned ${metrics?.cleaned_rows} clean rows, ` +
      `${metrics?.dropped_rows} dropped.`
    );

    // ── PROCESSING ───────────────────────────────────────────────────────────
    await prisma.dataset.update({
      where: { id: datasetId },
      data: { status: 'PROCESSING' },
    });

    // ── a. DatasetVersion snapshot ───────────────────────────────────────────
    const newVersion = (dataset.currentVersion || 0) + 1;
    await prisma.datasetVersion.create({
      data: {
        datasetId,
        versionNumber: newVersion,
        fileName: dataset.fileName,
        fileSize: dataset.fileSize,
        totalRows: metrics?.initial_rows,
        cleanedRows: metrics?.cleaned_rows,
        droppedRows: metrics?.dropped_rows,
        qualityScore: statistics?.dataQuality?.score || profile?.qualityScore,
        metrics: metrics || {},
      },
    });

    // ── b. DataProfile + ColumnStats (transaction) ───────────────────────────
    await prisma.$transaction(async (tx) => {
      // Upsert DataProfile
      if (profile) {
        await tx.dataProfile.upsert({
          where: { datasetId },
          create: {
            datasetId,
            profileData: profile,
            missingValuesCount: profile.missingValuesCount || 0,
            duplicatesCount: profile.duplicatesCount || 0,
            outliers: profile.outliersCount || 0,
          },
          update: {
            profileData: profile,
            missingValuesCount: profile.missingValuesCount || 0,
            duplicatesCount: profile.duplicatesCount || 0,
            outliers: profile.outliersCount || 0,
          },
        });
      }

      // Delete old column stats and re-insert fresh ones
      if (profile?.columns) {
        await tx.columnStat.deleteMany({ where: { datasetId } });

        const columnStatData = Object.entries(profile.columns).map(([colName, stats]) => ({
          datasetId,
          columnName: colName,
          dtype: stats.dtype || 'categorical',
          nullCount: stats.nullCount ?? 0,
          nullPct: stats.nullPct ?? 0,
          uniqueCount: stats.uniqueCount ?? 0,
          uniquePct: stats.uniquePct ?? 0,
          // Numeric
          minVal: typeof stats.minVal === 'string' ? null : (stats.minVal ?? null),
          maxVal: typeof stats.maxVal === 'string' ? null : (stats.maxVal ?? null),
          meanVal: stats.meanVal ?? null,
          medianVal: stats.medianVal ?? null,
          stdDev: stats.stdDev ?? null,
          q1: stats.q1 ?? null,
          q3: stats.q3 ?? null,
          iqr: stats.iqr ?? null,
          outlierCount: stats.outlierCount ?? null,
          // Categorical
          topValues: stats.topValues ?? null,
          sampleValues: stats.sampleValues ?? null,
        }));

        if (columnStatData.length > 0) {
          await tx.columnStat.createMany({ data: columnStatData });
        }
      }
    });

    logger.info(`Dataset ${datasetId}: profile and column stats stored`);

    // ── c. SalesData batch insert ────────────────────────────────────────────
    if (cleanedData && Array.isArray(cleanedData) && cleanedData.length > 0) {
      await importCleanedData(datasetId, cleanedData);
    }

    // ── PROFILING status update ──────────────────────────────────────────────
    await prisma.dataset.update({
      where: { id: datasetId },
      data: {
        status: 'PROFILING',
        totalRows: metrics?.initial_rows,
        cleanedRows: metrics?.cleaned_rows,
        droppedRows: metrics?.dropped_rows,
        qualityScore: statistics?.dataQuality?.score || profile?.qualityScore,
        currentVersion: newVersion,
        metadata: { columnMap: columnMap || {} },
      },
    });

    // ── d. ValidationIssues ──────────────────────────────────────────────────
    if (validationIssues && Array.isArray(validationIssues) && validationIssues.length > 0) {
      // Clear old issues first to avoid duplication on reprocess
      await prisma.validationIssue.deleteMany({ where: { datasetId } });

      await prisma.validationIssue.createMany({
        data: validationIssues.map((issue) => ({
          datasetId,
          issueType: issue.type,
          severity: issue.severity === 'ERROR' ? 'ERROR'
            : issue.severity === 'WARNING' ? 'WARNING' : 'INFO',
          columnName: issue.column || null,
          message: issue.message,
        })),
      });
    }

    // ── e. Forecasts ─────────────────────────────────────────────────────────
    if (forecasts && typeof forecasts === 'object') {
      const forecastRecords = Object.entries(forecasts)
        .filter(([, v]) => v !== null)
        .map(([horizon, data]) => ({
          datasetId,
          horizon: parseInt(horizon),
          forecastData: data.forecastData || [],
          trend: data.trend || null,
          mape: data.mape ?? null,
          modelUsed: data.modelUsed || null,
        }));

      if (forecastRecords.length > 0) {
        // Remove stale forecasts before inserting fresh
        await prisma.forecast.deleteMany({ where: { datasetId } });
        await prisma.forecast.createMany({ data: forecastRecords });
        logger.info(`Dataset ${datasetId}: ${forecastRecords.length} forecast horizons stored`);
      }
    }

    // ── f. Business Insights ─────────────────────────────────────────────────
    if (insights && typeof insights === 'object') {
      await prisma.businessInsight.deleteMany({ where: { datasetId } });

      const insightRecords = Object.entries(insights)
        .map(([type, data]) => ({
          datasetId,
          insightType: type,
          data: data,
        }));

      if (insightRecords.length > 0) {
        await prisma.businessInsight.createMany({ data: insightRecords });
        logger.info(`Dataset ${datasetId}: ${insightRecords.length} insight types stored`);
      }

      // ── f(b). Structured Recommendations ─────────────────────────────────────
      if (insights.EXECUTIVE_SUMMARY?.structuredRecommendations) {
        await prisma.recommendation.deleteMany({ where: { datasetId } });
        const recs = insights.EXECUTIVE_SUMMARY.structuredRecommendations.map((r) => ({
          datasetId,
          description: r.description,
          priority: r.priority || 'MEDIUM',
          businessImpact: r.businessImpact,
          revenueImpact: r.revenueImpact,
          difficulty: r.difficulty || 'MEDIUM',
          confidenceScore: r.confidenceScore,
          evidence: r.evidence || null,
        }));
        if (recs.length > 0) {
          await prisma.recommendation.createMany({ data: recs });
        }
      }

      // ── f(c). Timeline Events ────────────────────────────────────────────────
      if (insights.EXECUTIVE_SUMMARY?.timelineEvents) {
        // Just append to timeline, don't delete old
        const events = insights.EXECUTIVE_SUMMARY.timelineEvents.map((e) => ({
          datasetId,
          eventType: e.eventType,
          description: e.description,
          impact: e.impact || null,
        }));
        if (events.length > 0) {
          await prisma.timelineEvent.createMany({ data: events });
        }
      }
    }

    // ── g. Correlation Matrix ────────────────────────────────────────────────
    if (statistics?.correlationMatrix) {
      await prisma.correlationMatrix.deleteMany({ where: { datasetId } });
      await prisma.correlationMatrix.create({
        data: {
          datasetId,
          matrixData: statistics.correlationMatrix,
        },
      });
    }

    // ── COMPLETED ────────────────────────────────────────────────────────────
    await prisma.dataset.update({
      where: { id: datasetId },
      data: { status: 'COMPLETED', processedAt: new Date() },
    });

    // ── Audit log ────────────────────────────────────────────────────────────
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'PROCESS_DATASET',
        entityType: 'DATASET',
        entityId: datasetId,
        datasetId,
        changes: {
          version: newVersion,
          totalRows: metrics?.initial_rows,
          cleanedRows: metrics?.cleaned_rows,
          qualityScore: statistics?.dataQuality?.score || profile?.qualityScore,
        },
      },
    });

    logger.info(`Dataset ${datasetId}: processing COMPLETED (v${newVersion})`);

    return {
      success: true,
      message: 'Dataset processed successfully',
      datasetId,
      version: newVersion,
      metrics,
      qualityScore: statistics?.dataQuality?.score || profile?.qualityScore,
    };
  } catch (error) {
    logger.error(`Dataset ${datasetId}: processing FAILED —`, error.message);

    await prisma.dataset.update({
      where: { id: datasetId },
      data: { status: 'FAILED' },
    }).catch(() => {}); // Don't throw if this update also fails

    throw error;
  }
};

// ─────────────────────────────────────────────────────────
// Batch insert cleaned sales records
// ─────────────────────────────────────────────────────────

/**
 * Inserts cleaned sales records in chunks of 1000 to avoid Prisma limits.
 * Maps Python camelCase/snake_case field names to Prisma model fields.
 */
const importCleanedData = async (datasetId, cleanedData) => {
  const BATCH_SIZE = 1000;
  let totalInserted = 0;

  for (let i = 0; i < cleanedData.length; i += BATCH_SIZE) {
    const batch = cleanedData.slice(i, i + BATCH_SIZE);

    const records = batch
      .filter((r) => r.date && r.amount != null)
      .map((record) => ({
        datasetId,
        date: new Date(record.date),
        customerId: record.customer_id || 'UNKNOWN',
        productCategory: record.product_category || 'Unknown',
        productName: record.product_name || null,
        subCategory: record.sub_category || null,
        amount: parseFloat(record.amount) || 0,
        region: record.region || 'Unknown',
        country: record.country || null,
        city: record.city || null,
        state: record.state || null,
        quantity: record.quantity != null ? parseInt(record.quantity) : null,
        discount: record.discount != null ? parseFloat(record.discount) : null,
        profit: record.profit != null ? parseFloat(record.profit) : null,
        shippingCost: record.shipping_cost != null ? parseFloat(record.shipping_cost) : null,
        orderPriority: record.order_priority || null,
      }));

    if (records.length > 0) {
      await prisma.salesData.createMany({ data: records });
      totalInserted += records.length;
    }
  }

  logger.info(`Dataset ${datasetId}: imported ${totalInserted} sales records`);
};

// ─────────────────────────────────────────────────────────
// Reprocess dataset
// ─────────────────────────────────────────────────────────

/**
 * Re-run the ETL pipeline for an existing dataset.
 * Clears existing SalesData before re-inserting.
 */
const reprocessDataset = async (datasetId, userId) => {
  const dataset = await getDataset(datasetId, userId);

  if (!dataset.fileName) {
    throw new AppError('No file available for reprocessing', 400);
  }

  const filePath = path.join(
    process.env.UPLOAD_DIR || './uploads',
    datasetId,
    dataset.fileName
  );

  if (!fs.existsSync(filePath)) {
    throw new AppError('Original file not found on disk', 404);
  }

  // Clear existing sales data (fresh reprocess)
  await prisma.salesData.deleteMany({ where: { datasetId } });

  logger.info(`Dataset ${datasetId}: starting reprocess by user ${userId}`);
  return processDataset(datasetId, filePath, userId);
};

// ─────────────────────────────────────────────────────────
// Delete dataset
// ─────────────────────────────────────────────────────────

const deleteDataset = async (datasetId, userId) => {
  await getDataset(datasetId, userId);

  await prisma.dataset.update({
    where: { id: datasetId },
    data: { deletedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      action: 'DELETE_DATASET',
      entityType: 'DATASET',
      entityId: datasetId,
      datasetId,
    },
  });

  logger.info(`Dataset ${datasetId}: soft-deleted by user ${userId}`);
};

module.exports = {
  createDataset,
  getDataset,
  listDatasets,
  getDatasetVersions,
  getDatasetPreview,
  processDataset,
  reprocessDataset,
  deleteDataset,
};
