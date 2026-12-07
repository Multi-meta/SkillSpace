const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');

function readUser(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !process.env.JWT_ACCESS_SECRET) return null;

  try {
    const payload = jwt.verify(match[1], process.env.JWT_ACCESS_SECRET);
    if (!payload.sub || !['student', 'admin'].includes(payload.role)) return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

function protect(req, res, next) {
  const user = readUser(req);
  if (!user) return next(new ApiError(401, 'Authentication required'));
  req.user = user;
  next();
}

function optionalAuth(req, res, next) {
  const user = readUser(req);
  if (user) req.user = user;
  next();
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to access this resource'));
    next();
  };
}

module.exports = { protect, optionalAuth, allowRoles };
