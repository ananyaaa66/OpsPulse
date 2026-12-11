const mongoose = require('mongoose');
const { getDatabaseStatus } = require('../config/db');
const { asyncHandler } = require('../utils/asyncHandler');
const { ServiceUnavailableError } = require('../utils/errors');

const getHealth = asyncHandler(async (req, res) => {
  const dbStatus = getDatabaseStatus();

  if (!dbStatus.isConnected || !mongoose.connection.db) {
    throw new ServiceUnavailableError('Database connection is not ready', 'SERVICE_UNAVAILABLE', {
      database: dbStatus.status,
    });
  }

  try {
    await mongoose.connection.db.admin().ping();
  } catch (err) {
    throw new ServiceUnavailableError('Database health ping failed', 'SERVICE_UNAVAILABLE', {
      database: 'unreachable',
    });
  }

  return res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'opspulse-api',
      database: dbStatus.status,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

module.exports = { getHealth };
