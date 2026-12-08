const express = require('express');
const { body } = require('express-validator');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validateRequest');
const { updateProfile } = require('../controllers/contentController');

const router = express.Router();
router.patch('/profile', protect, allowRoles('student'), [
  body('branch').optional().isString().trim().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  body('year').optional().isInt({ min: 1, max: 4 }),
  body('goal').optional().isIn(['mass_recruiters', 'product', 'startup', 'core', 'higher_studies']),
  body().custom((value) => value && Object.keys(value).length > 0).withMessage('Provide at least one profile field'),
  validate
], updateProfile);
module.exports = router;
