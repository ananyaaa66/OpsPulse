const { env } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { app } = require('./app');

async function startServer() {
  await connectDatabase(env.MONGODB_URI);

  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(
      `OpsPulse server listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`
    );
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (err) {
        console.error('Error during database disconnect:', err);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

startServer().catch((err) => {
  console.error('Failed to start OpsPulse server:', err);
  process.exit(1);
});
