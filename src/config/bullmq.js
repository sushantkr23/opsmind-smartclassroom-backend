const logger = require('../utils/logger');

let recordingQueue = null;
let aiProcessingQueue = null;
let analyticsQueue = null;
let emailQueue = null;
let connection = null;

const isRedisConfigured = () => {
  const url = process.env.REDIS_URL;
  return url && !url.includes('<') && !url.includes('your_redis');
};

if (isRedisConfigured()) {
  try {
    const { Queue, QueueEvents } = require('bullmq');

    const url = new URL(process.env.REDIS_URL);
    const isTLS = url.protocol === 'rediss:';

    connection = {
      host: url.hostname,
      port: parseInt(url.port) || 6379,
      password: url.password || undefined,
      username: url.username || undefined,
      ...(isTLS && { tls: {} }),
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
    };

    recordingQueue    = new Queue('recording',      { connection, prefix: '{opsmind}', settings: { skipVersionCheck: true } });
    aiProcessingQueue = new Queue('ai-processing',  { connection, prefix: '{opsmind}', settings: { skipVersionCheck: true } });
    analyticsQueue    = new Queue('analytics',       { connection, prefix: '{opsmind}', settings: { skipVersionCheck: true } });
    emailQueue        = new Queue('email',           { connection, prefix: '{opsmind}', settings: { skipVersionCheck: true } });

    const setupEvents = (queue) => {
      const events = new QueueEvents(queue.name, { connection, prefix: '{opsmind}' });
      events.on('completed', ({ jobId }) => logger.info(`✅ Job ${jobId} done in [${queue.name}]`));
      events.on('failed', ({ jobId, failedReason }) => logger.error(`❌ Job ${jobId} failed in [${queue.name}]: ${failedReason}`));
      // Suppress eviction policy warning on Redis Cloud free tier
      events.on('error', (err) => {
        if (err.message?.includes('Eviction') || err.message?.includes('volatile')) return;
        logger.error(`QueueEvents error: ${err.message}`);
      });
    };

    [recordingQueue, aiProcessingQueue, analyticsQueue, emailQueue].forEach(setupEvents);
    logger.info('✅ BullMQ queues initialized (Redis Cloud)');
  } catch (err) {
    logger.warn(`⚠️  BullMQ init failed: ${err.message} — queues disabled`);
  }
} else {
  logger.warn('⚠️  REDIS_URL not configured — BullMQ queues disabled (AI background jobs will not run)');
}

module.exports = { recordingQueue, aiProcessingQueue, analyticsQueue, emailQueue, connection };
