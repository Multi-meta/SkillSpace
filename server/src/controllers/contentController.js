const mongoose = require('mongoose');
const Branch = require('../models/Branch');
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const logAction = require('../services/audit.service');

const categories = ['academics', 'placement', 'gate', 'psu', 'bridge'];
const goals = ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies'];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clean = (obj) => Object.fromEntries(Object.entries(obj || {}).filter(([, value]) => value !== undefined));
const isId = (id) => mongoose.Types.ObjectId.isValid(id);

async function checkBranch(branch) {
  if (branch === null || branch === undefined || branch === '') return null;
  if (!isId(branch)) throw new ApiError(400, 'branch must be a valid Branch id or null');
  if (!(await Branch.exists({ _id: branch }))) throw new ApiError(400, 'Branch not found');
  return branch;
}

exports.listBranches = wrap(async (req, res) => {
  res.json({ branches: await Branch.find().sort({ order: 1, name: 1 }).select('name slug code description status order icon') });
});

exports.createBranch = wrap(async (req, res) => {
  const branch = await Branch.create(clean(req.body));
  res.status(201).json({ branch });
});

exports.updateBranch = wrap(async (req, res) => {
  const branch = await Branch.findByIdAndUpdate(req.params.id, clean(req.body), { new: true, runValidators: true });
  if (!branch) throw new ApiError(404, 'Branch not found');
  res.json({ branch });
});

exports.setBranchStatus = wrap(async (req, res) => {
  const branch = await Branch.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
  if (!branch) throw new ApiError(404, 'Branch not found');
  res.json({ branch });
});

function courseInput(body) {
  const fields = ['title', 'slug', 'description', 'thumbnailUrl', 'category', 'accessType', 'price', 'yearFrom', 'yearTo', 'goals', 'tags', 'companyTags', 'order', 'status'];
  const input = clean(Object.fromEntries(fields.map((key) => [key, body[key]])));
  if (Object.prototype.hasOwnProperty.call(body, 'branch')) input.branch = body.branch;
  return input;
}

exports.createCourse = wrap(async (req, res) => {
  const input = courseInput(req.body);
  if (input.status === 'published') throw new ApiError(400, 'Create courses as drafts and publish them through the publish endpoint');
  input.status = 'draft';
  if (Object.prototype.hasOwnProperty.call(input, 'branch')) input.branch = await checkBranch(input.branch);
  const course = await Course.create(input);
  res.status(201).json({ course });
});

exports.listAdminCourses = wrap(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.branch === 'common') filter.branch = null;
  else if (req.query.branch) {
    const branch = await Branch.findOne({ slug: req.query.branch }).select('_id');
    if (!branch) throw new ApiError(400, 'Unknown branch slug');
    filter.branch = branch._id;
  }
  if (req.query.category) filter.category = req.query.category;
  const courses = await Course.find(filter).sort({ order: 1, createdAt: -1 }).populate('branch', 'name slug');
  res.json({ courses });
});

exports.getAdminCourse = wrap(async (req, res) => {
  const course = await Course.findById(req.params.id).populate('branch', 'name slug');
  if (!course) throw new ApiError(404, 'Course not found');
  const lessons = await Lesson.find({ course: course._id }).sort({ order: 1 });
  res.json({ course, lessons });
});

exports.listAdminLessons = wrap(async (req, res) => {
  const filter = {};
  if (req.query.course) {
    if (!isId(req.query.course)) throw new ApiError(400, 'course must be a valid Course id');
    filter.course = req.query.course;
  }
  const lessons = await Lesson.find(filter).sort({ course: 1, order: 1 });
  res.json({ lessons });
});

exports.updateCourse = wrap(async (req, res) => {
  const input = courseInput(req.body);
  if (input.status === 'published') throw new ApiError(400, 'Use the publish endpoint to publish a course');
  if (Object.prototype.hasOwnProperty.call(input, 'branch')) input.branch = await checkBranch(input.branch);
  const course = await Course.findById(req.params.id);
  if (!course) throw new ApiError(404, 'Course not found');
  Object.assign(course, input);
  await course.save();
  res.json({ course });
});

exports.deleteCourse = wrap(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new ApiError(404, 'Course not found');
  await Lesson.deleteMany({ course: course._id });
  await course.deleteOne();
  res.json({ message: 'Course deleted' });
});

exports.publishCourse = wrap(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw new ApiError(404, 'Course not found');
  const lessonCount = await Lesson.countDocuments({ course: course._id });
  if (!lessonCount) throw new ApiError(400, 'A course needs at least one lesson before it can be published');
  if (course.accessType === 'paid' && !(await Lesson.exists({ course: course._id, isPreview: true }))) {
    throw new ApiError(400, 'A paid course needs at least one preview lesson before it can be published');
  }
  course.status = 'published';
  await course.save();
  await logAction({ actor: req.user.id, action: 'content.published', entityType: 'Course', entityId: course._id });
  res.json({ course });
});

exports.unpublishCourse = wrap(async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, { status: 'draft' }, { new: true, runValidators: true });
  if (!course) throw new ApiError(404, 'Course not found');
  await logAction({ actor: req.user.id, action: 'content.unpublished', entityType: 'Course', entityId: course._id });
  res.json({ course });
});

exports.createLesson = wrap(async (req, res) => {
  if (!isId(req.body.course)) throw new ApiError(400, 'course must be a valid Course id');
  if (!(await Course.exists({ _id: req.body.course }))) throw new ApiError(404, 'Course not found');
  const lesson = await Lesson.create({ course: req.body.course, title: req.body.title, videoUrl: req.body.videoUrl, notes: req.body.notes, durationMin: req.body.durationMin, order: req.body.order, isPreview: req.body.isPreview });
  res.status(201).json({ lesson });
});

exports.updateLesson = wrap(async (req, res) => {
  const fields = ['course', 'title', 'videoUrl', 'notes', 'durationMin', 'order', 'isPreview'];
  const input = clean(Object.fromEntries(fields.map((key) => [key, req.body[key]])));
  if (input.course !== undefined) {
    if (!isId(input.course)) throw new ApiError(400, 'course must be a valid Course id');
    if (!(await Course.exists({ _id: input.course }))) throw new ApiError(404, 'Course not found');
  }
  const lesson = await Lesson.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
  if (!lesson) throw new ApiError(404, 'Lesson not found');
  res.json({ lesson });
});

exports.deleteLesson = wrap(async (req, res) => {
  const lesson = await Lesson.findByIdAndDelete(req.params.id);
  if (!lesson) throw new ApiError(404, 'Lesson not found');
  res.json({ message: 'Lesson deleted' });
});

exports.listCourses = wrap(async (req, res) => {
  const filter = { status: 'published' };
  if (req.query.branch) {
    if (req.query.branch === 'common') filter.branch = null;
    else {
      const branch = await Branch.findOne({ slug: req.query.branch }).select('_id');
      if (!branch) throw new ApiError(400, 'Unknown branch slug');
      filter.branch = branch._id;
    }
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.accessType) filter.accessType = req.query.accessType;
  if (req.query.company) filter.companyTags = req.query.company.toLowerCase();
  if (req.query.tag) filter.tags = req.query.tag.toLowerCase();
  if (req.query.year) filter.$and = [{ $or: [{ yearFrom: { $exists: false } }, { yearFrom: { $lte: Number(req.query.year) } }] }, { $or: [{ yearTo: { $exists: false } }, { yearTo: { $gte: Number(req.query.year) } }] }];
  if (req.query.goal) filter.$or = [{ goals: req.query.goal }, { goals: { $size: 0 } }];
  if (req.query.q) filter.$text = { $search: req.query.q };
  const page = Number(req.query.page || 1), limit = Number(req.query.limit || 20);
  const [courses, total] = await Promise.all([
    Course.find(filter).sort(req.query.q ? { score: { $meta: 'textScore' }, order: 1 } : { order: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('branch', 'name slug'),
    Course.countDocuments(filter)
  ]);
  res.json({ courses, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.getCourse = wrap(async (req, res) => {
  const course = await Course.findOne({ slug: req.params.slug, status: 'published' }).populate('branch', 'name slug');
  if (!course) throw new ApiError(404, 'Course not found');
  const lessons = await Lesson.find({ course: course._id }).sort({ order: 1 }).select('title durationMin order isPreview videoUrl');
  const visibleLessons = lessons.map((lesson) => {
    const data = lesson.toObject();
    if (!lesson.isPreview) delete data.videoUrl;
    return data;
  });
  res.json({ course, lessons: visibleLessons });
});

function groupCourses(courses) {
  const groups = Object.fromEntries(categories.map((category) => [category, []]));
  for (const course of courses) groups[course.category].push(course);
  return groups;
}

exports.getBranchHub = wrap(async (req, res) => {
  const branch = await Branch.findOne({ slug: req.params.slug });
  if (!branch) throw new ApiError(404, 'Branch not found');
  const projection = 'title slug description accessType price category tags yearFrom yearTo order';
  const [local, common] = await Promise.all([
    Course.find({ branch: branch._id, status: 'published' }).select(projection).sort({ order: 1 }),
    Course.find({ branch: null, status: 'published' }).select(projection).sort({ order: 1 })
  ]);
  res.json({ branch, courses: groupCourses(local), common: groupCourses(common) });
});

exports.updateProfile = wrap(async (req, res) => {
  const updates = {};
  if (req.body.branch !== undefined) {
    const branch = await Branch.findOne({ slug: req.body.branch }).select('slug');
    if (!branch) throw new ApiError(400, 'Profile branch must be an existing branch slug');
    updates['profile.branch'] = branch.slug;
  }
  if (req.body.year !== undefined) updates['profile.year'] = req.body.year;
  if (req.body.goal !== undefined) updates['profile.goal'] = req.body.goal;
  const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true, runValidators: true }).select('name email role profile');
  res.json({ user });
});

exports.validators = { categories, goals, slugPattern };
