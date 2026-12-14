const express = require('express');
const datasetController = require('../controllers/datasetController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * DATASET ROUTES
 * @path /api/v1/datasets
 */

/**
 * POST /api/v1/datasets
 * @description Create dataset metadata record (before upload)
 * @auth Required
 * @body { name, description? }
 */
router.post('/', authenticate, datasetController.create);

/**
 * GET /api/v1/datasets
 * @description List user's datasets with pagination
 * @auth Required
 * @query skip=0 take=10
 */
router.get('/', authenticate, datasetController.list);

/**
 * GET /api/v1/datasets/samples
 * @description List built-in downloadable sample CSV datasets
 * @auth Required
 */
router.get('/samples', authenticate, datasetController.getSamples);

/**
 * GET /api/v1/datasets/samples/:filename
 * @description Download a built-in sample CSV dataset
 * @auth Required
 */
router.get('/samples/:filename', authenticate, datasetController.downloadSample);

/**
 * GET /api/v1/datasets/:datasetId
 * @description Get dataset with profile, validation issues, and versions
 * @auth Required
 */
router.get('/:datasetId', authenticate, datasetController.get);

/**
 * GET /api/v1/datasets/:datasetId/preview
 * @description First 100 rows of cleaned SalesData for this dataset
 * @auth Required
 */
router.get('/:datasetId/preview', authenticate, datasetController.getPreview);

/**
 * GET /api/v1/datasets/:datasetId/versions
 * @description Full version history (upload count, rows, quality score per version)
 * @auth Required
 */
router.get('/:datasetId/versions', authenticate, datasetController.getVersions);

/**
 * GET /api/v1/datasets/:datasetId/stats
 * @description Column-level statistics for this dataset
 * @auth Required
 */
router.get('/:datasetId/stats', authenticate, datasetController.getStats);

/**
 * POST /api/v1/datasets/:datasetId/reprocess
 * @description Trigger reprocessing from the original file (refreshes insights)
 * @auth Required
 * @returns 202 Accepted
 */
router.post('/:datasetId/reprocess', authenticate, datasetController.reprocess);

/**
 * DELETE /api/v1/datasets/:datasetId
 * @description Soft-delete dataset (sets deletedAt)
 * @auth Required
 */
router.delete('/:datasetId', authenticate, datasetController.deleteDataset);

module.exports = router;
