const mongoose = require('mongoose');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connects Mongoose to MongoDB using the supplied URI.
 */
async function connectDatabase(mongoUri) {
  if (!mongoUri) {
    throw new Error('Cannot connect to MongoDB without a connection URI.');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
    minPoolSize: process.env.NODE_ENV === 'production' ? 1 : 0,
  });

  return mongoose.connection;
}

/**
 * Cleanly closes the active Mongoose connection.
 */
async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Returns the current Mongoose connection status label and connectivity flag.
 */
function getDatabaseStatus() {
  const stateCode = mongoose.connection.readyState;
  return {
    readyState: stateCode,
    status: READY_STATE_LABELS[stateCode] || 'unknown',
    isConnected: stateCode === 1,
  };
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
};
