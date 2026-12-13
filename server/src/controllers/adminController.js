const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const Pass = require('../models/Pass');
const ApiError = require('../utils/ApiError');
const logAction = require('../services/audit.service');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function pagination(query) {
  const page = Number(query.page || 1), limit = Number(query.limit || 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, 'Invalid pagination; page must be positive and limit must be 1 to 100');
  return { page, limit, skip: (page - 1) * limit };
}

exports.payments = wrap(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) { const date = new Date(req.query.from); if (Number.isNaN(date.getTime())) throw new ApiError(400, 'from must be a valid date'); filter.createdAt.$gte = date; }
    if (req.query.to) { const date = new Date(req.query.to); if (Number.isNaN(date.getTime())) throw new ApiError(400, 'to must be a valid date'); filter.createdAt.$lte = date; }
  }
  const [payments, total] = await Promise.all([Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('student', 'name email').lean(), Payment.countDocuments(filter)]);
  res.json({ payments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.stats = wrap(async (req, res) => {
  const [revenue, byBranch, totalEnrollments, activePassEnrollments, sold] = await Promise.all([
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: 'student' } }, { $group: { _id: { $ifNull: ['$profile.branch', 'unassigned'] }, users: { $sum: 1 } } }, { $sort: { users: -1 } }]),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ itemType: 'pass', $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }),
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: { itemType: '$itemType', item: '$item' }, sales: { $sum: 1 }, revenue: { $sum: '$amount' } } }, { $sort: { sales: -1, revenue: -1 } }, { $limit: 5 }])
  ]);
  const models = { course: Course, testSeries: TestSeries, pass: Pass };
  const topItems = await Promise.all(sold.map(async (entry) => {
    const Model = models[entry._id.itemType];
    const item = await Model.findById(entry._id.item).select('title name slug').lean();
    return { itemType: entry._id.itemType, item: item ? { id: item._id, name: item.title || item.name, slug: item.slug } : null, sales: entry.sales, revenuePaise: entry.revenue };
  }));
  res.json({ totalRevenuePaise: revenue[0]?.revenue || 0, paidPayments: revenue[0]?.count || 0, usersByBranch: byBranch, totalEnrollments, activePassEnrollments, topSellingItems: topItems });
});

exports.users = wrap(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.search) {
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { email: { $regex: escaped, $options: 'i' } }];
  }
  const [users, total] = await Promise.all([User.find(filter).select('name email role status profile createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), User.countDocuments(filter)]);
  res.json({ users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.toggleUserBlock = wrap(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(400, 'User id is invalid');
  if (String(req.user.id) === req.params.id) throw new ApiError(400, 'Admins cannot block themselves');
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  user.status = user.status === 'active' ? 'blocked' : 'active';
  await user.save();
  await logAction({ actor: req.user.id, action: user.status === 'blocked' ? 'user.blocked' : 'user.unblocked', entityType: 'User', entityId: user._id, meta: { status: user.status } });
  res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role, status: user.status } });
});
