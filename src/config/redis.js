const logger = require('../utils/logger');

let redisClient = null;

const isRedisConfigured = () => {
  const url = process.env.REDIS_URL;
  return url && !url.includes('<') && !url.includes('your_redis');
};

const connectRedis = () => {
  if (!isRedisConfigured()) {
    logger.warn('⚠️  REDIS_URL not configured — Redis disabled');
    return null;
  }

  try {
    const Redis = require('ioredis');
    const url = new URL(process.env.REDIS_URL);
    const isTLS = url.protocol === 'rediss:';

    redisClient = new Redis({
      host: url.hostname,
      port: parseInt(url.port) || 6379,
      password: url.password || undefined,
      username: url.username || undefined,
      ...(isTLS && { tls: {} }),
      lazyConnect: false,
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 300, 3000)),
    });

    redisClient.on('connect', () => logger.info('✅ Redis Cloud connected'));
    redisClient.on('error',   (err) => logger.warn(`⚠️  Redis error: ${err.message}`));
    redisClient.on('close',   () => logger.warn('Redis connection closed'));

    return redisClient;
  } catch (err) {
    logger.warn(`⚠️  Redis connection failed: ${err.message}`);
    return null;
  }
};

const getRedis = () => redisClient;

module.exports = { connectRedis, getRedis, isRedisConfigured };
