const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function readUser(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !process.env.JWT_ACCESS_SECRET) return null;

  try {
    const payload = jwt.verify(match[1], process.env.JWT_ACCESS_SECRET);
    if (!payload.sub || !['student', 'teacher', 'admin'].includes(payload.role)) return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

async function protect(req, res, next) {
  const user = readUser(req);
  if (!user) return next(new ApiError(401, 'Authentication required'));
  try {
    const currentUser = await User.findById(user.id).select('role status profile');
    if (!currentUser) return next(new ApiError(401, 'Authentication required'));
    if (currentUser.status === 'blocked') return next(new ApiError(403, 'Your account is blocked'));
    req.user = { id: currentUser._id.toString(), role: currentUser.role, profile: currentUser.profile };
    return next();
  } catch (error) {
    return next(error);
  }
}

async function optionalAuth(req, res, next) {
  const user = readUser(req);
  if (!user) return next();
  try {
    const currentUser = await User.findById(user.id).select('role status profile');
    if (currentUser && currentUser.status !== 'blocked') req.user = { id: currentUser._id.toString(), role: currentUser.role, profile: currentUser.profile };
    return next();
  } catch (error) {
    return next(error);
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to access this resource'));
    next();
  };
}

module.exports = { protect, optionalAuth, allowRoles };
