import app from './app.js';
import env from './config/env.js';
import { connectDB } from './config/db.js';
import logger from './utils/logger.js';

const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(env.port, () => {
      logger.info(`CompanyIQ server running in ${env.nodeEnv} mode on port ${env.port}`);
    });

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Rejection', { reason: reason?.message || String(reason) });
      server.close(() => process.exit(1));
    });
  } catch (error) {
    logger.error('Failed to start CompanyIQ server', { error: error.message });
    process.exit(1);
  }
};

startServer();
