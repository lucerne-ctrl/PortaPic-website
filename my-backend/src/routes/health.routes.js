const express = require('express');
const { getHealth, getDbHealth } = require('../controllers/health.controller');
const { publicReadLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.get('/health', publicReadLimiter, getHealth);
router.get('/db-health', publicReadLimiter, getDbHealth);

module.exports = router;
