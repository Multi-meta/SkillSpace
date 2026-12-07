const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const RefreshToken = require('../models/RefreshToken');

const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function createAccessToken(user) {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET is not configured');
  }

  return jwt.sign(
    { role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { subject: user._id.toString(), expiresIn: '15m' }
  );
}

async function createRefreshToken(user) {
  const token = crypto.randomBytes(64).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await RefreshToken.create({
    user: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
  });
  return token;
}

function refreshCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TOKEN_TTL_MS
  };
}

module.exports = { createAccessToken, createRefreshToken, refreshCookieOptions, REFRESH_TOKEN_TTL_MS };
