const fs = require('fs');
const path = require('path');
const { ValidationError } = require('../utils/errors');
const logger = require('../config/logger');
const datasetService = require('./datasetService');

/**
 * UPLOAD SERVICE
 * ──────────────
 * Handles file validation, storage, and async processing trigger.
 *
 * Supported file types: .csv, .xlsx, .xls
 * Max file size: configurable via MAX_FILE_SIZE env var (default 50MB)
 */

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || 52428800);
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const ALLOWED_EXTENSIONS = new Set(['csv', 'xlsx', 'xls']);

// Ensure upload directory exists on startup
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ─────────────────────────────────────────────────────────
// File validation
// ─────────────────────────────────────────────────────────

const validateFile = (file) => {
  if (!file) throw new ValidationError('No file provided');

  if (file.size > MAX_FILE_SIZE) {
    throw new ValidationError(
      `File size ${(file.size / 1024 / 1024).toFixed(1)}MB exceeds ` +
      `the maximum allowed size of ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)}MB`
    );
  }

  const ext = path.extname(file.originalname).slice(1).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new ValidationError(
      `File type .${ext} is not supported. Accepted: ${[...ALLOWED_EXTENSIONS].join(', ')}`
    );
  }
};

// ─────────────────────────────────────────────────────────
// Handle upload
// ─────────────────────────────────────────────────────────

/**
 * Handle file upload workflow:
 *  1. Validate file (size, extension)
 *  2. Create Dataset metadata record
 *  3. Move file from multer temp → uploads/{datasetId}/
 *  4. Update Dataset with file details
 *  5. Trigger async ETL (setImmediate — returns 202 immediately)
 *
 * @param {object} file     - Multer file object
 * @param {object} data     - Request body { name?, description? }
 * @param {string} userId   - Authenticated user ID
 * @returns {object} Dataset info and status
 */
const handleUpload = async (file, data, userId) => {
  try {
    validateFile(file);

    logger.info(`Upload started: ${file.originalname} (${file.size} bytes) by user ${userId}`);

    // Create Dataset metadata (PENDING status)
    const dataset = await datasetService.createDataset(userId, {
      name: data?.name || path.parse(file.originalname).name,
      description: data?.description || null,
    });

    // Move file from multer's temp dir to a dataset-specific directory
    const datasetDir = path.join(UPLOAD_DIR, dataset.id);
    if (!fs.existsSync(datasetDir)) {
      fs.mkdirSync(datasetDir, { recursive: true });
    }

    const permanentPath = path.join(datasetDir, file.originalname);
    fs.renameSync(file.path, permanentPath);

    // Update dataset with actual file details
    const prisma = require('../utils/prisma');
    await prisma.dataset.update({
      where: { id: dataset.id },
      data: {
        fileName: file.originalname,
        fileSize: file.size,
      },
    });

    logger.info(`File saved at ${permanentPath} for dataset ${dataset.id}`);

    // Async ETL — fire and forget, returns 202 immediately
    setImmediate(async () => {
      try {
        await datasetService.processDataset(dataset.id, permanentPath, userId);
      } catch (err) {
        logger.error(`Background ETL failed for dataset ${dataset.id}:`, err.message);
      }
    });

    return {
      success: true,
      message: 'File uploaded successfully. ETL pipeline started.',
      dataset: {
        id: dataset.id,
        name: dataset.name,
        status: 'PENDING',
        fileName: file.originalname,
        fileSize: file.size,
      },
    };
  } catch (error) {
    // Clean up temp file on validation error
    if (file?.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    throw error;
  }
};

// ─────────────────────────────────────────────────────────
// Cleanup utility
// ─────────────────────────────────────────────────────────

/**
 * Remove upload directories older than ageInHours.
 * Should be called periodically (e.g. daily cron).
 */
const cleanupOldFiles = async (ageInHours = 24) => {
  try {
    const cutoff = Date.now() - ageInHours * 3600 * 1000;
    const dirs = fs.readdirSync(UPLOAD_DIR);

    for (const dir of dirs) {
      const dirPath = path.join(UPLOAD_DIR, dir);
      if (!fs.lstatSync(dirPath).isDirectory()) continue;

      const stat = fs.statSync(dirPath);
      if (stat.mtimeMs < cutoff) {
        fs.rmSync(dirPath, { recursive: true, force: true });
        logger.info(`Cleaned up old upload directory: ${dirPath}`);
      }
    }
  } catch (err) {
    logger.error('File cleanup error:', err.message);
  }
};

module.exports = { handleUpload, validateFile, cleanupOldFiles };
