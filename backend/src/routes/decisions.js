const express = require('express');
const router = express.Router();
const decisionsController = require('../controllers/decisionsController');
const { authenticate } = require('../middleware/auth');

/**
 * GET /api/v1/decisions/timeline
 * @description Get decision timeline events for a dataset
 */
router.get('/timeline', authenticate, decisionsController.getTimeline);

/**
 * GET /api/v1/decisions/actions
 * @description Get recommendations for a dataset
 */
router.get('/actions', authenticate, decisionsController.getActions);

/**
 * PUT /api/v1/decisions/actions/:id
 * @description Update the status of a recommendation
 */
router.put('/actions/:id', authenticate, decisionsController.updateActionStatus);

module.exports = router;
