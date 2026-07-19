const prisma = require('../utils/prisma');
const datasetService = require('../services/datasetService');
const logger = require('../config/logger');

/**
 * INSIGHTS CONTROLLER
 * ───────────────────
 * Serves cached business insights generated during dataset processing.
 * All insight types (TOP_PRODUCTS, GROWTH_RATE, etc.) are stored in
 * the BusinessInsight table after Python ETL completes.
 */

/**
 * GET /api/v1/insights/:datasetId
 * @description Returns all cached insights for a dataset, grouped by type.
 * @auth Required
 */
const getInsights = async (req, res, next) => {
  try {
    const { datasetId } = req.params;

    // Authorization check — dataset must belong to the requesting user
    await datasetService.getDataset(datasetId, req.userId);

    const insights = await prisma.businessInsight.findMany({
      where: { datasetId },
      orderBy: { generatedAt: 'desc' },
    });

    // Group by insightType for easy consumption by the frontend
    const grouped = {};
    for (const insight of insights) {
      grouped[insight.insightType] = {
        data: insight.data,
        generatedAt: insight.generatedAt,
      };
    }

    res.json({
      success: true,
      data: {
        datasetId,
        insights: grouped,
        totalTypes: Object.keys(grouped).length,
        lastUpdated: insights[0]?.generatedAt || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/insights/:datasetId/:insightType
 * @description Returns a single insight type for a dataset.
 * @auth Required
 */
const getInsightByType = async (req, res, next) => {
  try {
    const { datasetId, insightType } = req.params;

    await datasetService.getDataset(datasetId, req.userId);

    const insight = await prisma.businessInsight.findFirst({
      where: { datasetId, insightType: insightType.toUpperCase() },
      orderBy: { generatedAt: 'desc' },
    });

    if (!insight) {
      return res.json({
        success: true,
        data: null,
        message: `No insight of type '${insightType}' found for this dataset.`,
      });
    }

    res.json({
      success: true,
      data: {
        insightType: insight.insightType,
        data: insight.data,
        generatedAt: insight.generatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/insights/:datasetId/regenerate
 * @description Triggers a full reprocess of the dataset to refresh all insights.
 * This is an async operation — returns immediately with 202 Accepted.
 * @auth Required
 */
const regenerateInsights = async (req, res, next) => {
  try {
    const { datasetId } = req.params;

    const dataset = await datasetService.getDataset(datasetId, req.userId);

    if (dataset.status === 'PROCESSING' || dataset.status === 'VALIDATING') {
      return res.status(409).json({
        success: false,
        message: 'Dataset is already being processed. Please wait.',
      });
    }

    logger.info(`Dataset ${datasetId}: regeneration requested by user ${req.userId}`);

    // Fire-and-forget async reprocess
    setImmediate(async () => {
      try {
        await datasetService.reprocessDataset(datasetId, req.userId);
      } catch (error) {
        logger.error(`Regeneration failed for dataset ${datasetId}:`, error.message);
      }
    });

    res.status(202).json({
      success: true,
      message: 'Insight regeneration started. Poll /api/v1/datasets/:datasetId for status.',
      datasetId,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getInsights,
  getInsightByType,
  regenerateInsights,
};
