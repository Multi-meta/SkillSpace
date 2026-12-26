const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const { register, login, refresh, logout, me } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication requests. Please try again later.' }
});

const profileValidators = [
  body('profile').optional().isObject().withMessage('Profile must be an object'),
  body('profile.branch').optional().isString().trim().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage('Branch must be a valid slug'),
  body('profile.year').optional().isInt({ min: 1, max: 4 }).withMessage('Year must be from 1 to 4'),
  body('profile.goal').optional().isIn([
    'mass_recruiters',
    'product',
    'startup',
    'core',
    'higher_studies'
  ]).withMessage('Goal is invalid')
];

router.use(authLimiter);

router.post('/register', [
  body('name').isString().trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isString().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ...profileValidators
], register);

router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isString().notEmpty().withMessage('Password is required'),
  body('role').isIn(['student', 'teacher', 'admin']).withMessage('Select Student, Teacher, or Admin to log in')
], login);

router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', protect, me);

module.exports = router;
