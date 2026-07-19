const express = require('express');
const multer = require('multer');
const datasetController = require('../controllers/datasetController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  dest: './uploads/temp',
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || 52428800), // 50MB
  },
});

/**
 * UPLOAD ROUTES
 * @path /api/v1/upload
 */

/**
 * POST /api/v1/upload
 * @description Upload CSV/Excel file for processing
 * @auth Required
 * @fileUpload {file} file - CSV or Excel file (required)
 * @body {string} name - Dataset name (optional, defaults to filename)
 * @body {string} description - Dataset description (optional)
 * @returns {object} Dataset info with upload status
 * @status 202 Accepted - File accepted, processing in background
 * @note Processing happens asynchronously. Poll /api/v1/datasets/:datasetId for status
 */
router.post('/', authenticate, upload.single('file'), datasetController.uploadFile);

module.exports = router;
