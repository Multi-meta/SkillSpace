const express = require('express');
const { query } = require('express-validator');
const { optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validateRequest');
const controller = require('../controllers/roadmapController');
const goals = ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies'];
const router = express.Router();
router.get('/', optionalAuth, [query('branch').optional().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), query('year').optional().isInt({ min: 1, max: 4 }), query('goal').optional().isIn(goals), validate], controller.getRoadmap);
module.exports = router;
