const prisma = require('../utils/prisma');
const { AppError } = require('../utils/errors');
const logger = require('../config/logger');

exports.getTimeline = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    if (!datasetId) throw new AppError('datasetId is required', 400);

    const events = await prisma.timelineEvent.findMany({
      where: { datasetId },
      orderBy: { date: 'desc' }
    });

    res.status(200).json({ status: 'success', data: events });
  } catch (error) {
    next(error);
  }
};

exports.getActions = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    if (!datasetId) throw new AppError('datasetId is required', 400);

    const recommendations = await prisma.recommendation.findMany({
      where: { datasetId },
      orderBy: { priority: 'asc' } // Assuming CRITICAL is enum 0, or sort logic needed
    });

    // To ensure correct sorting: CRITICAL > HIGH > MEDIUM > LOW
    const sortOrder = { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4 };
    recommendations.sort((a, b) => sortOrder[a.priority] - sortOrder[b.priority]);

    res.status(200).json({ status: 'success', data: recommendations });
  } catch (error) {
    next(error);
  }
};

exports.updateActionStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // PENDING, ACCEPTED, REJECTED, COMPLETED

    if (!['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED'].includes(status)) {
      throw new AppError('Invalid status', 400);
    }

    const rec = await prisma.recommendation.findUnique({ where: { id } });
    if (!rec) throw new AppError('Recommendation not found', 404);

    const updated = await prisma.recommendation.update({
      where: { id },
      data: { status }
    });

    // If accepted or completed, generate a timeline event
    if (status === 'ACCEPTED' || status === 'COMPLETED') {
      await prisma.timelineEvent.create({
        data: {
          datasetId: rec.datasetId,
          eventType: 'ACTION_UPDATED',
          description: `Recommendation marked as ${status}: ${rec.description}`,
          impact: rec.businessImpact || null,
          status: status
        }
      });
    }

    res.status(200).json({ status: 'success', data: updated });
  } catch (error) {
    next(error);
  }
};
