'use strict';

const { Pool } = require('pg');
const { createClient } = require('redis');
const config = require('./config');
const { createApp } = require('./app');

async function main() {
  const db = new Pool(config.db);
  db.on('error', (err) => console.error('[db]', err.message));

  const redis = createClient(config.redis);
  redis.on('error', (err) => console.error('[redis]', err.message));
  await redis.connect();

  const server = createApp({ db, redis, config }).listen(config.port, (err) => {
    if (err) throw err;
    console.log(`[server] listening on :${config.port}`);
  });

  const shutdown = () => {
    setTimeout(() => process.exit(1), 8000).unref();
    server.close(async () => {
      await Promise.allSettled([db.end(), redis.close()]);
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[fatal]', err.message);
  process.exit(1);
});
