'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const helmet = require('helmet');

const COOKIE_NAME = 'auth_token';

// Compared against when the user does not exist, so that response time
// does not reveal which usernames are valid. Same cost as the stored hashes.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);

// Only the hash is stored: reading Redis does not reveal usable tokens.
// product-service must build the key in the same way.
const sessionKey = (token) =>
  `session:${crypto.createHash('sha256').update(token).digest('hex')}`;

function isValidLogin(body) {
  const { username, password } = body ?? {};
  return typeof username === 'string' && username.length >= 1 && username.length <= 50
    && typeof password === 'string' && password.length >= 1
    && Buffer.byteLength(password) <= 72; // bcrypt ignores everything after 72 bytes
}

function createApp({ db, redis, config }) {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', async (_req, res) => {
    try {
      await Promise.all([db.query('SELECT 1'), redis.ping()]);
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    if (!isValidLogin(req.body)) {
      return res.status(400).json({ error: 'username and password are required' });
    }
    const { username, password } = req.body;

    const { rows } = await db.query(
      'SELECT id, username, password_hash FROM users WHERE username = $1',
      [username],
    );
    const user = rows[0];
    const matches = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !matches) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = crypto.randomBytes(32).toString('base64url');
    await redis.set(
      sessionKey(token),
      JSON.stringify({ userId: user.id, username: user.username }),
      { expiration: { type: 'EX', value: config.sessionTtlSeconds } },
    );

    // JavaScript cannot create HttpOnly cookies, so the server sets it.
    // The token is deliberately not in the body, where scripts could read it.
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api',
      maxAge: config.sessionTtlSeconds * 1000,
    });
    res.set('Cache-Control', 'no-store');
    return res.json({ username: user.username, expiresIn: config.sessionTtlSeconds });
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
