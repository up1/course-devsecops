'use strict';

const mysql = require('mysql2/promise');

function createPool(dbConfig) {
  return mysql.createPool({
    ...dbConfig,
    // MySQL 8.4 (caching_sha2_password) without TLS needs the server's public key.
    // OK on the private compose network; use TLS if the DB is on an untrusted network.
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// MySQL can take a while to boot in containers: retry instead of crashing.
async function waitForDb(pool, { retries = 30, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`[db] not ready (${attempt}/${retries}): ${err.code || err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error('Database did not become ready in time');
}

// Tiny idempotent "migration" so the workshop needs no extra tooling.
async function migrate(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(120) NOT NULL,
      description VARCHAR(1000) NULL,
      status ENUM('todo','doing','done') NOT NULL DEFAULT 'todo',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

module.exports = { createPool, waitForDb, migrate };
