const prisma = require('../utils/prisma');

const requireApiLimit = async (req, res, next) => {
  try {
    const id = req.userId; // set by authenticate middleware

    // Fetch latest user data to get accurate apiCount and role
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // Admin bypasses limits
    if (user.role === 'ADMIN') {
      return next();
    }

    if (user.apiCount >= 10) {
      const error = new Error('You have reached the maximum limit of 10 AI requests. Please upgrade your plan.');
      error.status = 429;
      throw error;
    }

    // Increment count and proceed
    await prisma.user.update({
      where: { id },
      data: { apiCount: { increment: 1 } },
    });

    next();
  } catch (error) {
    if (error.status === 429) {
      return res.status(429).json({ success: false, message: error.message });
    }
    next(error);
  }
};

module.exports = {
  requireApiLimit,
};
