'use strict';

const crypto = require('node:crypto');
const cookieParser = require('cookie-parser');
const express = require('express');
const helmet = require('helmet');

const COOKIE_NAME = 'auth_token';
const MAX_ID = 2147483647; // PostgreSQL INTEGER

// Must match the key format used by authentication-service.
const sessionKey = (token) =>
  `session:${crypto.createHash('sha256').update(token).digest('hex')}`;

function createApp({ db, redis }) {
  const app = express();
  app.use(helmet());

  app.get('/health', async (_req, res) => {
    try {
      await Promise.all([db.query('SELECT 1'), redis.ping()]);
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });

  // Redis removes expired tokens itself, so a missing key means invalid or expired.
  const requireSession = async (req, res, next) => {
    const token = req.cookies[COOKIE_NAME];
    const session = typeof token === 'string' && token
      ? await redis.get(sessionKey(token))
      : null;
    if (!session) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    return next();
  };

  app.get('/api/products/:id', cookieParser(), requireSession, async (req, res) => {
    const id = Number(req.params.id);
    if (!/^\d+$/.test(req.params.id) || id < 1 || id > MAX_ID) {
      return res.status(400).json({ error: 'id must be a positive integer' });
    }

    const { rows } = await db.query(
      'SELECT id, name, description, price, stock FROM products WHERE id = $1',
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.set('Cache-Control', 'no-store');
    // pg returns NUMERIC as a string
    return res.json({ ...rows[0], price: Number(rows[0].price) });
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // Express 5 forwards rejected promises here. Never leak details to clients.
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'Invalid request' });
    }
    console.error('[error]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
