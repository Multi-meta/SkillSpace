const mongoose = require('mongoose');
const Pass = require('../models/Pass');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const Lesson = require('../models/Lesson');
const Branch = require('../models/Branch');
const ApiError = require('../utils/ApiError');
const logAction = require('../services/audit.service');
const { getAccess, passCoversItem } = require('../services/access.service');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const models = { course: Course, testSeries: TestSeries };
const categories = ['academics', 'placement', 'gate', 'psu', 'bridge'];

async function coverDetails(pass) {
  const summary = Object.fromEntries(categories.map((c) => [c, { courses: 0, testSeries: 0 }]));
  const [courses, series] = await Promise.all([Course.find({ status: 'published' }).populate('branch', 'name slug').lean(), TestSeries.find({ status: 'published' }).populate('branch', 'name slug').lean()]);
  const includedCourses = courses.filter((item) => passCoversItem(pass, 'course', item)).map((item) => ({ _id: item._id, title: item.title, slug: item.slug, category: item.category, branch: item.branch?.name || 'Common' }));
  const includedSeries = series.filter((item) => passCoversItem(pass, 'testSeries', item)).map((item) => ({ _id: item._id, title: item.title, slug: item.slug, category: item.category, branch: item.branch?.name || 'Common' }));
  for (const item of includedCourses) summary[item.category].courses++;
  for (const item of includedSeries) summary[item.category].testSeries++;
  return { summary, included: { courses: includedCourses, testSeries: includedSeries } };
}
exports.listPasses = wrap(async (req, res) => {
  const passes = await Pass.find({ status: 'published' }).sort({ order: 1, name: 1 }).lean();
  res.json({ passes: await Promise.all(passes.map(async (p) => ({ ...p, ...(await coverDetails(p)) }))) });
});
exports.getPass = wrap(async (req, res) => {
  const pass = await Pass.findOne({ slug: req.params.slug, status: 'published' }).lean();
  if (!pass) throw new ApiError(404, 'Pass not found');
  res.json({ pass: { ...pass, ...(await coverDetails(pass)) } });
});
exports.adminPasses = wrap(async (req, res) => res.json({ passes: await Pass.find().sort({ order: 1, createdAt: -1 }) }));
exports.createPass = wrap(async (req, res) => { const pass = await Pass.create(req.body); await logAction({ actor: req.user.id, action: 'pass.created', entityType: 'Pass', entityId: pass._id }); res.status(201).json({ pass }); });
exports.updatePass = wrap(async (req, res) => { const pass = await Pass.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }); if (!pass) throw new ApiError(404, 'Pass not found'); await logAction({ actor: req.user.id, action: 'pass.changed', entityType: 'Pass', entityId: pass._id }); res.json({ pass }); });
exports.deletePass = wrap(async (req, res) => { const pass = await Pass.findByIdAndDelete(req.params.id); if (!pass) throw new ApiError(404, 'Pass not found'); res.json({ message: 'Pass deleted' }); });
exports.enrollFree = wrap(async (req, res) => {
  const { itemType, itemId } = req.body;
  if (!models[itemType] || !mongoose.Types.ObjectId.isValid(itemId)) throw new ApiError(400, 'itemType or itemId is invalid');
  const item = await models[itemType].findById(itemId);
  if (!item || item.status !== 'published') throw new ApiError(404, 'Item not found');
  if (item.accessType !== 'free') throw new ApiError(400, 'Only free items can be enrolled for free');
  const enrollment = await Enrollment.findOneAndUpdate({ student: req.user.id, itemType, item: itemId }, { $setOnInsert: { source: 'free', expiresAt: null } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  res.status(200).json({ enrollment });
});
exports.myEnrollments = wrap(async (req, res) => {
  const enrollments = await Enrollment.find({ student: req.user.id }).populate('item').sort({ createdAt: -1 }).lean();
  res.json({ enrollments: enrollments.map((e) => ({ ...e, item: e.item ? { _id: e.item._id, name: e.item.name || e.item.title, slug: e.item.slug, category: e.item.category, accessType: e.item.accessType } : null, ...(e.itemType === 'pass' ? { daysLeft: e.expiresAt ? Math.max(0, Math.ceil((new Date(e.expiresAt) - Date.now()) / 86400000)) : null } : {}) })) });
});
exports.courseLessons = wrap(async (req, res) => {
  const course = await Course.findOne({ slug: req.params.slug, status: 'published' });
  if (!course) throw new ApiError(404, 'Course not found');
  const allowed = (await getAccess(req.user, 'course', course)).allowed;
  const lessons = await Lesson.find({ course: course._id }).sort({ order: 1 }).select('title notes durationMin order isPreview videoUrl').lean();
  res.json({ lessons: lessons.map((l) => allowed || l.isPreview ? l : (({ videoUrl, ...rest }) => ({ ...rest, locked: true }))(l)) });
});
exports.itemAccess = wrap(async (req, res) => {
  const { itemType, itemId } = req.query;
  if (!models[itemType] || !mongoose.Types.ObjectId.isValid(itemId)) throw new ApiError(400, 'itemType or itemId is invalid');
  const item = await models[itemType].findById(itemId);
  if (!item || item.status !== 'published') throw new ApiError(404, 'Item not found');
  res.json(await getAccess(req.user, itemType, item));
});
exports.passesFor = (type) => wrap(async (req, res) => {
  const Model = models[type]; const item = await Model.findOne({ slug: req.params.slug, status: 'published' }).populate('branch', 'slug');
  if (!item) throw new ApiError(404, 'Item not found');
  const passes = (await Pass.find({ status: 'published' }).sort({ order: 1 }).lean()).filter((p) => passCoversItem(p, type, item));
  res.json({ passes });
});
