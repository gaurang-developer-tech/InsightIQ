const prisma = require('../utils/prisma');

const requireApiLimit = async (req, res, next) => {
  try {
    const id = req.userId;

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // Admin and shared Demo Analyst bypass strict daily AI quotas
    if (user.role === 'ADMIN' || user.email === 'demo@insightiq.ai') {
      return next();
    }

    const MAX_API_CALLS = 100;
    const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

    let currentApiCount = user.apiCount;
    const timeSinceLastReset = Date.now() - new Date(user.lastApiReset).getTime();

    if (timeSinceLastReset > TWENTY_FOUR_HOURS) {
      await prisma.user.update({
        where: { id },
        data: {
          apiCount: 0,
          lastApiReset: new Date(),
        },
      });
      currentApiCount = 0;
    }

    if (currentApiCount >= MAX_API_CALLS) {
      return res.status(429).json({
        success: false,
        message: `You have reached the daily limit of ${MAX_API_CALLS} AI requests per 24 hours.`,
      });
    }

    await prisma.user.update({
      where: { id },
      data: { apiCount: { increment: 1 } },
    });

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requireApiLimit,
};
