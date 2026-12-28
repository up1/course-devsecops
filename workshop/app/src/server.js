'use strict';

const { load } = require('./config');
const { createPool, waitForDb, migrate } = require('./db');
const { createApp } = require('./app');

async function main() {
  const config = load();
  const pool = createPool(config.db);
  await waitForDb(pool);
  await migrate(pool);

  const app = createApp(pool, { apiKey: config.apiKey });
  const server = app.listen(config.port, () => {
    console.log(`[server] listening on :${config.port}`);
  });

  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('[fatal]', err.message);
  process.exit(1);
});
