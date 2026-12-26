const express = require('express');
const { protect, allowRoles } = require('../middleware/auth');
const controller = require('../controllers/attemptController');

const router = express.Router();
router.get('/tests/:id', protect, allowRoles('student'), controller.getTest);
router.get('/tests/:id/leaderboard', protect, allowRoles('student', 'admin'), controller.leaderboard);
router.post('/tests/:id/start', protect, allowRoles('student'), controller.startAttempt);
router.get('/attempts/my', protect, allowRoles('student'), controller.myAttempts);
router.put('/attempts/:id/answer', protect, allowRoles('student'), controller.saveAnswer);
router.post('/attempts/:id/submit', protect, allowRoles('student'), controller.submitAttempt);
router.get('/attempts/:id', protect, allowRoles('student', 'admin'), controller.getAttempt);

module.exports = router;
