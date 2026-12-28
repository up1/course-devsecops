'use strict';

const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const STATUSES = ['todo', 'doing', 'done'];

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Returns { value } or { error } so handlers stay small.
function validateTask(body, { partial = false } = {}) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { error: 'Body must be a JSON object' };
  }
  const out = {};
  if (body.title !== undefined || !partial) {
    if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.length > 120) {
      return { error: 'title must be a string of 1-120 characters' };
    }
    out.title = body.title.trim();
  }
  if (body.description !== undefined) {
    if (body.description !== null && (typeof body.description !== 'string' || body.description.length > 1000)) {
      return { error: 'description must be a string up to 1000 characters' };
    }
    out.description = body.description;
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) {
      return { error: `status must be one of: ${STATUSES.join(', ')}` };
    }
    out.status = body.status;
  }
  return { value: out };
}

function createApp(pool, { apiKey }) {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));
  app.use(rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

  // Write operations require an API key (simple demo of authN).
  const requireApiKey = (req, res, next) => {
    const provided = req.get('x-api-key');
    if (!provided || !safeEqual(provided, apiKey)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return next();
  };

  const parseId = (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: 'id must be a positive integer' });
    }
    req.taskId = id;
    return next();
  };

  app.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (_err) {
      res.status(503).json({ status: 'degraded' });
    }
  });

  app.get('/api/tasks', async (_req, res, next) => {
    try {
      const [rows] = await pool.query('SELECT * FROM tasks ORDER BY id DESC LIMIT 100');
      res.json(rows);
    } catch (err) { next(err); }
  });

  app.get('/api/tasks/:id', parseId, async (req, res, next) => {
    try {
      // Parameterised query => no SQL injection.
      const [rows] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [req.taskId]);
      if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
      return res.json(rows[0]);
    } catch (err) { return next(err); }
  });

  app.post('/api/tasks', requireApiKey, async (req, res, next) => {
    const { value, error } = validateTask(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const [result] = await pool.execute(
        'INSERT INTO tasks (title, description, status) VALUES (?, ?, ?)',
        [value.title, value.description ?? null, value.status ?? 'todo'],
      );
      const [rows] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
      return res.status(201).json(rows[0]);
    } catch (err) { return next(err); }
  });

  app.put('/api/tasks/:id', requireApiKey, parseId, async (req, res, next) => {
    const { value, error } = validateTask(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    const fields = Object.keys(value);
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });
    try {
      // Column names come from our own whitelist (validateTask), never from user input.
      const setClause = fields.map((f) => `${f} = ?`).join(', ');
      const [result] = await pool.execute(
        `UPDATE tasks SET ${setClause} WHERE id = ?`,
        [...fields.map((f) => value[f]), req.taskId],
      );
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
      const [rows] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [req.taskId]);
      return res.json(rows[0]);
    } catch (err) { return next(err); }
  });

  app.delete('/api/tasks/:id', requireApiKey, parseId, async (req, res, next) => {
    try {
      const [result] = await pool.execute('DELETE FROM tasks WHERE id = ?', [req.taskId]);
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
      return res.status(204).end();
    } catch (err) { return next(err); }
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // Never leak stack traces or SQL errors to clients.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error('[error]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp, validateTask };
