const express = require('express');
const healthRoutes = require('./health.routes');
const publicRoutes = require('./public.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.use(healthRoutes);
router.use(publicRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
