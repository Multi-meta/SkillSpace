const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createAccessToken, createRefreshToken, refreshCookieOptions } = require('../services/token.service');
const crypto = require('crypto');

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

  const { email, password, role } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.status === 'blocked') {
    throw new ApiError(403, 'Your account is blocked. Please contact support.');
  }
  if (user.role !== role) {
    throw new ApiError(403, 'The selected login role does not match this account. Choose the correct role and try again.');
  }

  const accessToken = createAccessToken(user);
  const refreshToken = await createRefreshToken(user);
  res.cookie('refreshToken', refreshToken, refreshCookieOptions());
  res.status(200).json({ accessToken, user: publicUser(user) });
});

const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  if (!rawToken) throw new ApiError(401, 'Refresh token required');

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const storedToken = await RefreshToken.findOne({ tokenHash });
  if (!storedToken) throw new ApiError(401, 'Invalid refresh token');

  if (storedToken.revoked) {
    await RefreshToken.updateMany({ user: storedToken.user }, { $set: { revoked: true } });
    throw new ApiError(401, 'Refresh token reuse detected. Please log in again.');
  }
  if (storedToken.expiresAt <= new Date()) throw new ApiError(401, 'Refresh token expired');

  const user = await User.findById(storedToken.user);
  if (!user || user.status !== 'active') throw new ApiError(401, 'User is unavailable');

  const revokedToken = await RefreshToken.findOneAndUpdate(
    { _id: storedToken._id, revoked: false, expiresAt: { $gt: new Date() } },
    { $set: { revoked: true } },
    { new: true }
  );
  if (!revokedToken) {
    await RefreshToken.updateMany({ user: storedToken.user }, { $set: { revoked: true } });
    throw new ApiError(401, 'Refresh token reuse detected. Please log in again.');
  }

  const newRawToken = await createRefreshToken(user);
  const newHash = crypto.createHash('sha256').update(newRawToken).digest('hex');
  const replacement = await RefreshToken.findOne({ tokenHash: newHash }).select('_id');
  await RefreshToken.updateOne({ _id: revokedToken._id }, { $set: { replacedBy: replacement._id } });

  res.cookie('refreshToken', newRawToken, refreshCookieOptions());
  res.json({ accessToken: createAccessToken(user) });
});

const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  if (rawToken) {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await RefreshToken.updateOne({ tokenHash, revoked: false }, { $set: { revoked: true } });
  }
  res.clearCookie('refreshToken', refreshCookieOptions());
  res.status(200).json({ message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ user: publicUser(user) });
});

module.exports = { register, login, refresh, logout, me };
