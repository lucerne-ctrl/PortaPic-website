const express = require('express');
const { getHealth, getDbHealth } = require('../controllers/health.controller');

const router = express.Router();

router.get('/health', getHealth);
router.get('/db-health', getDbHealth);

module.exports = router;
