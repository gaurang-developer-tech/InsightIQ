const prisma = require('../utils/prisma');
const datasetService = require('../services/datasetService');
const { AppError } = require('../utils/errors');

exports.getTimeline = async (req, res, next) => {
  try {
    const { datasetId } = req.query;
    if (!datasetId) throw new AppError('datasetId is required', 400);

    await datasetService.getDataset(datasetId, req.userId);

    const events = await prisma.timelineEvent.findMany({
      where: { datasetId },
      orderBy: { date: 'desc' },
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

    await datasetService.getDataset(datasetId, req.userId);

    const recommendations = await prisma.recommendation.findMany({
      where: { datasetId },
      orderBy: { priority: 'asc' },
    });

    // Ensure sorting: CRITICAL > HIGH > MEDIUM > LOW
    const sortOrder = { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 4 };
    recommendations.sort((a, b) => (sortOrder[a.priority] || 99) - (sortOrder[b.priority] || 99));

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

    const rec = await prisma.recommendation.findUnique({
      where: { id },
      include: { dataset: { select: { userId: true } } },
    });
    if (!rec) throw new AppError('Recommendation not found', 404);
    if (rec.dataset?.userId !== req.userId) {
      throw new AppError('Unauthorized to update this recommendation', 403);
    }

    const updated = await prisma.recommendation.update({
      where: { id },
      data: { status },
    });

    if (status === 'ACCEPTED' || status === 'COMPLETED') {
      await prisma.timelineEvent.create({
        data: {
          datasetId: rec.datasetId,
          eventType: 'ACTION_UPDATED',
          description: `Recommendation marked as ${status}: ${rec.description}`,
          impact: rec.businessImpact || null,
          status,
        },
      });
    }

    res.status(200).json({ status: 'success', data: updated });
  } catch (error) {
    next(error);
  }
};
