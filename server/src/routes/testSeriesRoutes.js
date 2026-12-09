const express = require('express');
const { query, param } = require('express-validator');
const controller = require('../controllers/testContentController');
const validate = require('../middleware/validateRequest');
const router = express.Router();
const categories = ['academics', 'placement', 'gate', 'psu'];
const goals = ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies'];
router.get('/', [
  query('branch').optional().matches(/^(?:common|[a-z0-9]+(?:-[a-z0-9]+)*)$/), query('category').optional().isIn(categories),
  query('accessType').optional().isIn(['free', 'paid']), query('company').optional().matches(/^[a-z0-9-]+$/i), query('tag').optional().matches(/^[a-z0-9-]+$/i),
  query('year').optional().isInt({ min: 1, max: 4 }), query('goal').optional().isIn(goals), query('q').optional().isString().trim().isLength({ min: 1, max: 100 }),
  query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), validate
], controller.listSeries);
router.get('/:slug', [param('slug').matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), validate], controller.getSeries);
module.exports = router;
