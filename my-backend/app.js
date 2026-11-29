const express = require('express');
const cors = require('cors');
const { port } = require('./src/config/env');
require('./src/config/pgTypes');
const apiRoutes = require('./src/routes');
const { notFoundHandler, errorHandler } = require('./src/middleware/errorHandler');

const DEFAULT_ALLOWED_ORIGINS = 'http://localhost:3000,http://127.0.0.1:5500';
const allowedOrigins = (process.env.ALLOWED_ORIGINS || DEFAULT_ALLOWED_ORIGINS)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    allowedHeaders: ['Content-Type', 'x-admin-key'],
  })
);
app.use(express.json({ limit: '100kb' }));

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
