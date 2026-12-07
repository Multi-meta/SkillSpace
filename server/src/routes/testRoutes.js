const express = require('express');
const { protect, allowRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/admin-only', protect, allowRoles('admin'), (req, res) => {
  res.json({ message: 'Admin access granted', user: req.user });
});

router.get('/student-only', protect, allowRoles('student'), (req, res) => {
  res.json({ message: 'Student access granted', user: req.user });
});

module.exports = router;
