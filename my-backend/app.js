const path = require('path');
const { port, nodeEnv } = require('./src/config/env');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('./src/config/pgTypes');
const apiRoutes = require('./src/routes');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');

const isProduction = nodeEnv === 'production' || Boolean(process.env.VERCEL);

function normalizeOrigin(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return u.origin.toLowerCase();
  } catch (_) {
    return '';
  }
}

const configuredOrigins = new Set(
  [
    process.env.FRONTEND_ORIGIN || '',
    process.env.ALLOWED_ORIGINS || '',
    process.env.VERCEL_URL || '',
    process.env.VERCEL_BRANCH_URL || '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL || '',
    isProduction ? 'https://portapic.id,https://www.portapic.id,https://portapic-website.vercel.app' : '',
  ]
    .join(',')
    .split(',')
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean)
);

function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (normalized && configuredOrigins.has(normalized)) return true;

  if (!isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
    return true;
  }
  return false;
}

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    callback(null, {
      origin: isOriginAllowed(origin),
      credentials: true,
      allowedHeaders: ['Content-Type', 'X-Requested-With'],
      exposedHeaders: ['Retry-After'],
    });
  })
);
app.use(express.json({ limit: '100kb' }));

// Enforce application/json on JSON write endpoints & block prototype-pollution keys
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function hasForbiddenKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKeys(obj[key])) return true;
  }
  return false;
}

app.use('/api', (req, res, next) => {
  const method = req.method.toUpperCase();
  const isWrite = method === 'POST' || method === 'PUT' || method === 'PATCH';
  const isMultipartRoute = req.path === '/upload';
  const isEmptyLogout = req.path === '/admin/logout';

  if (isWrite && !isMultipartRoute && !isEmptyLogout) {
    const contentLength = Number(req.get('content-length') || 0);
    if (contentLength > 0 && !req.is('application/json')) {
      return res.status(415).json({
        status: 'error',
        error: 'Content-Type harus application/json.',
        message: 'Content-Type harus application/json.',
      });
    }
  }

  if (hasForbiddenKeys(req.body) || hasForbiddenKeys(req.query)) {
    return res.status(400).json({
      status: 'error',
      error: 'Permintaan mengandung field yang tidak diizinkan.',
      message: 'Permintaan mengandung field yang tidak diizinkan.',
    });
  }

  return next();
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'PortaPic API' });
});

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(port, () => {
    console.log(`PortaPic API listening on port ${port}`);
  });
}

module.exports = app;
