const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDatabase, disconnectDatabase } = require('../../src/config/db');
const { User } = require('../../src/models/User');
const { Service } = require('../../src/models/Service');
const { Deployment } = require('../../src/models/Deployment');
const { Incident } = require('../../src/models/Incident');

let mongoServer;

beforeAll(async () => {
  let uri = process.env.MONGODB_URI_TEST;

  if (!uri) {
    mongoServer = await MongoMemoryServer.create();
    uri = mongoServer.getUri();
  }

  await connectDatabase(uri);
  global.__TEST_MONGO_URI__ = uri;
  await Promise.all([
    User.init(),
    Service.init(),
    Deployment.init(),
    Incident.init(),
  ]);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
