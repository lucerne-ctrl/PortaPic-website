const path = require('path');
const { port, nodeEnv } = require('./src/config/env');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('./src/config/pgTypes');
const apiRoutes = require('./src/routes');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');

const isProduction = nodeEnv === 'production' || Boolean(process.env.VERCEL);

const configuredOrigins = [
  process.env.FRONTEND_ORIGIN || '',
  process.env.ALLOWED_ORIGINS || '',
  isProduction ? 'https://portapic.id,https://www.portapic.id,https://portapic-website.vercel.app' : '',
]
  .join(',')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function isOriginAllowed(origin, req) {
  if (!origin) return true;
  if (configuredOrigins.includes(origin)) return true;

  // Always allow same-origin requests (e.g. production custom domain or Vercel preview URLs)
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = String(req.get('x-forwarded-host') || req.get('host') || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (requestHost && originHost === requestHost) {
      return true;
    }
  } catch (_) {
    // Malformed Origin header
  }

  if (!isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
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
      origin: isOriginAllowed(origin, req),
      allowedHeaders: ['Content-Type', 'x-admin-key'],
    });
  })
);
app.use(express.json({ limit: '100kb' }));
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
