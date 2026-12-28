'use strict';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 1800),
  db: {
    host: required('DB_HOST'),
    port: Number(process.env.DB_PORT || 5432),
    database: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    connectionTimeoutMillis: 5000,
  },
  redis: {
    password: required('REDIS_PASSWORD'),
    socket: {
      host: required('REDIS_HOST'),
      port: Number(process.env.REDIS_PORT || 6379),
    },
    // Fail requests immediately while Redis is down instead of queueing them.
    disableOfflineQueue: true,
  },
};
