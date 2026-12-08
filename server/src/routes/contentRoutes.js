const express = require('express');
const { query, param, body } = require('express-validator');
const controller = require('../controllers/contentController');
const validate = require('../middleware/validateRequest');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();
const { categories, goals, slugPattern } = controller.validators;
router.use(optionalAuth);
router.get('/branches', controller.listBranches);
router.get('/branches/:slug/hub', param('slug').matches(slugPattern), validate, controller.getBranchHub);
router.get('/courses', [
  query('branch').optional().matches(/^(?:common|[a-z0-9]+(?:-[a-z0-9]+)*)$/), query('category').optional().isIn(categories),
  query('accessType').optional().isIn(['free', 'paid']), query('company').optional().matches(/^[a-z0-9-]+$/i), query('tag').optional().matches(/^[a-z0-9-]+$/i),
  query('year').optional().isInt({ min: 1, max: 4 }), query('goal').optional().isIn(goals), query('q').optional().isString().trim().isLength({ min: 1, max: 100 }),
  query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }), validate
], controller.listCourses);
router.get('/courses/:slug', param('slug').matches(slugPattern), validate, controller.getCourse);
module.exports = router;
