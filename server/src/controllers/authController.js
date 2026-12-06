const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function checkValidation(req) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, errors.array()[0].msg);
  }
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    profile: user.profile,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

const register = asyncHandler(async (req, res) => {
  checkValidation(req);

  const { name, email, password, profile } = req.body;
  const user = await User.create({
    name,
    email,
    password,
    role: 'student',
    profile
  });

  res.status(201).json({ user: publicUser(user) });
});

const login = asyncHandler(async (req, res) => {
  checkValidation(req);

  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.status === 'blocked') {
    throw new ApiError(403, 'Your account is blocked. Please contact support.');
  }

  if (!process.env.JWT_ACCESS_SECRET) {
    throw new ApiError(500, 'JWT_ACCESS_SECRET is not configured');
  }

  const accessToken = jwt.sign(
    { role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { subject: user._id.toString(), expiresIn: '15m' }
  );

  res.status(200).json({ accessToken, user: publicUser(user) });
});

module.exports = { register, login };
