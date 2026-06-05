const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('./app');
const { initSocket } = require('./src/config/socket');
const connectDB = require('./src/config/db');
const logger = require('./src/utils/logger');
const { setIO } = require('./src/services/notifications/realtimeNotification.service');
require('dotenv').config();

// Ensure required directories exist
const dirs = ['src/uploads/temp', 'logs'];
dirs.forEach(dir => { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); });

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = initSocket(server);
setIO(io);

// Initialize background job workers (only if Redis available)
try {
  require('./src/jobs/aiAnalysis.job');
  require('./src/jobs/reportGeneration.job');
  logger.info('✅ Background job workers initialized');
} catch (err) {
  logger.warn(`Background workers skipped: ${err.message}`);
}

// Start server
server.listen(PORT, () => {
  logger.info(`🚀 OPSMIND Server running on port ${PORT} [${process.env.NODE_ENV}]`);
  logger.info(`📖 API Docs: http://localhost:${PORT}/api/docs`);
});

// Handle unhandled rejections
process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled Rejection: ${err.message}`);
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.message}`);
  process.exit(1);
});

module.exports = server;
