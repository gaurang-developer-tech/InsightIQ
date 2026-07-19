const datasetService = require('../services/datasetService');
const uploadService = require('../services/uploadService');
const analyticsService = require('../services/analyticsService');
const { validate, datasetCreateSchema } = require('../utils/validators');
const logger = require('../config/logger');

/**
 * DATASET CONTROLLER
 * ──────────────────
 * Handles dataset management endpoints.
 */

/**
 * POST /api/v1/datasets
 * Create dataset metadata
 */
const create = async (req, res, next) => {
  try {
    const validatedData = validate(req.body, datasetCreateSchema);
    const dataset = await datasetService.createDataset(req.userId, validatedData);

    res.status(201).json({
      success: true,
      message: 'Dataset created successfully',
      data: { dataset },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/datasets
 * List user's datasets with pagination
 */
const list = async (req, res, next) => {
  try {
    const skip = parseInt(req.query.skip || 0);
    const take = Math.min(parseInt(req.query.take || 10), 100);

    const result = await datasetService.listDatasets(req.userId, skip, take);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/datasets/:datasetId
 * Get dataset details
 */
const get = async (req, res, next) => {
  try {
    const dataset = await datasetService.getDataset(req.params.datasetId, req.userId);

    res.json({
      success: true,
      data: { dataset },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/datasets/:datasetId/preview
 * First 100 rows
 */
const getPreview = async (req, res, next) => {
  try {
    const data = await datasetService.getDatasetPreview(req.params.datasetId, req.userId);

    res.json({
      success: true,
      data: { preview: data, count: data.length },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/datasets/:datasetId/versions
 * Version history
 */
const getVersions = async (req, res, next) => {
  try {
    const versions = await datasetService.getDatasetVersions(req.params.datasetId, req.userId);

    res.json({
      success: true,
      data: { versions, total: versions.length },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/datasets/:datasetId/stats
 * Column-level stats
 */
const getStats = async (req, res, next) => {
  try {
    // Auth check via getDataset
    await datasetService.getDataset(req.params.datasetId, req.userId);
    const stats = await analyticsService.getColumnStats(req.params.datasetId);

    res.json({
      success: true,
      data: { stats, count: stats.length },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/datasets/:datasetId/reprocess
 * Trigger reprocessing
 */
const reprocess = async (req, res, next) => {
  try {
    const dataset = await datasetService.getDataset(req.params.datasetId, req.userId);

    if (dataset.status === 'PROCESSING' || dataset.status === 'VALIDATING') {
      return res.status(409).json({
        success: false,
        message: 'Dataset is already being processed.',
      });
    }

    setImmediate(async () => {
      try {
        await datasetService.reprocessDataset(req.params.datasetId, req.userId);
      } catch (err) {
        logger.error(`Reprocess failed for dataset ${req.params.datasetId}:`, err.message);
      }
    });

    res.status(202).json({
      success: true,
      message: 'Reprocessing started. Poll /api/v1/datasets/:datasetId for status.',
      datasetId: req.params.datasetId,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/datasets/:datasetId
 * Soft delete
 */
const deleteDataset = async (req, res, next) => {
  try {
    await datasetService.deleteDataset(req.params.datasetId, req.userId);

    res.json({
      success: true,
      message: 'Dataset deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/upload
 * Upload and process CSV/Excel file
 */
const uploadFile = async (req, res, next) => {
  try {
    const result = await uploadService.handleUpload(req.file, req.body, req.userId);
    res.status(202).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  create,
  list,
  get,
  getPreview,
  getVersions,
  getStats,
  reprocess,
  deleteDataset,
  uploadFile,
};
