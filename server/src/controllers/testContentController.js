const mongoose = require('mongoose');
const { parse } = require('csv-parse/sync');
const Branch = require('../models/Branch');
const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const Test = require('../models/Test');
const Question = require('../models/Question');
const ApiError = require('../utils/ApiError');
const logAction = require('../services/audit.service');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const clean = (obj) => Object.fromEntries(Object.entries(obj || {}).filter(([, value]) => value !== undefined));
const seriesFields = ['title', 'slug', 'description', 'category', 'accessType', 'price', 'course', 'tags', 'companyTags', 'yearFrom', 'yearTo', 'goals', 'order'];
const seriesInput = (body) => {
  const data = clean(Object.fromEntries(seriesFields.map((key) => [key, body[key]])));
  if (Object.hasOwn(body, 'branch')) data.branch = body.branch;
  return data;
};

async function resolveBranch(value) {
  if (value === null || value === '' || value === undefined) return null;
  if (!isId(value)) throw new ApiError(400, 'branch must be a valid Branch id or null');
  if (!(await Branch.exists({ _id: value }))) throw new ApiError(400, 'Branch not found');
  return value;
}
async function validateCourse(value) {
  if (value === null || value === '' || value === undefined) return value === undefined ? undefined : null;
  if (!isId(value)) throw new ApiError(400, 'course must be a valid Course id or null');
  if (!(await Course.exists({ _id: value }))) throw new ApiError(400, 'Course not found');
  return value;
}
async function getTest(id) {
  if (!isId(id)) throw new ApiError(400, 'Test id is invalid');
  const test = await Test.findById(id);
  if (!test) throw new ApiError(404, 'Test not found');
  return test;
}
function checkPrice(input) {
  if (input.accessType === 'free' && input.price !== undefined && input.price !== 0) throw new ApiError(400, 'Free test series must have a price of 0');
  if (input.accessType === 'paid' && input.price !== undefined && (!Number.isSafeInteger(input.price) || input.price <= 0)) throw new ApiError(400, 'Paid test series must have a positive integer price in paise');
}

exports.createSeries = wrap(async (req, res) => {
  if (req.body.status === 'published') throw new ApiError(400, 'Create test series as drafts and publish through the publish endpoint');
  const input = seriesInput(req.body);
  input.status = 'draft';
  checkPrice(input);
  if (Object.hasOwn(input, 'branch')) input.branch = await resolveBranch(input.branch);
  if (Object.hasOwn(input, 'course')) input.course = await validateCourse(input.course);
  const series = await TestSeries.create(input);
  res.status(201).json({ series });
});

exports.listAdminSeries = wrap(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.branch === 'common') filter.branch = null;
  else if (req.query.branch) {
    const branch = await Branch.findOne({ slug: req.query.branch }).select('_id');
    if (!branch) throw new ApiError(400, 'Unknown branch slug');
    filter.branch = branch._id;
  }
  res.json({ testSeries: await TestSeries.find(filter).sort({ order: 1, createdAt: -1 }).populate('branch', 'name slug').populate('course', 'title slug') });
});

exports.getAdminSeries = wrap(async (req, res) => {
  const series = await TestSeries.findById(req.params.id).populate('branch', 'name slug').populate('course', 'title slug');
  if (!series) throw new ApiError(404, 'Test series not found');
  const tests = await Test.find({ series: series._id }).sort({ order: 1 });
  const testIds = tests.map((test) => test._id);
  const questions = await Question.find({ test: { $in: testIds } }).sort({ createdAt: 1 });
  res.json({ series, tests, questions });
});

exports.updateSeries = wrap(async (req, res) => {
  const input = seriesInput(req.body);
  if (Object.hasOwn(req.body, 'status')) throw new ApiError(400, 'Use publish or unpublish endpoint to change status');
  checkPrice(input);
  if (Object.hasOwn(input, 'branch')) input.branch = await resolveBranch(input.branch);
  if (Object.hasOwn(input, 'course')) input.course = await validateCourse(input.course);
  const series = await TestSeries.findById(req.params.id);
  if (!series) throw new ApiError(404, 'Test series not found');
  Object.assign(series, input);
  await series.save();
  res.json({ series });
});

exports.deleteSeries = wrap(async (req, res) => {
  const series = await TestSeries.findById(req.params.id);
  if (!series) throw new ApiError(404, 'Test series not found');
  const tests = await Test.find({ series: series._id }).select('_id');
  await Question.deleteMany({ test: { $in: tests.map((test) => test._id) } });
  await Test.deleteMany({ series: series._id });
  await series.deleteOne();
  res.json({ message: 'Test series deleted' });
});

exports.publishSeries = wrap(async (req, res) => {
  const series = await TestSeries.findById(req.params.id);
  if (!series) throw new ApiError(404, 'Test series not found');
  const count = await Test.countDocuments({ series: series._id });
  if (!count) throw new ApiError(400, 'A published test series needs at least one test');
  if (series.accessType === 'paid' && !(await Test.exists({ series: series._id, isPreview: true }))) throw new ApiError(400, 'A paid test series needs at least one preview test before it can be published');
  series.status = 'published';
  await series.save();
  await logAction({ actor: req.user.id, action: 'content.published', entityType: 'TestSeries', entityId: series._id });
  res.json({ series });
});

exports.unpublishSeries = wrap(async (req, res) => {
  const series = await TestSeries.findByIdAndUpdate(req.params.id, { status: 'draft' }, { new: true, runValidators: true });
  if (!series) throw new ApiError(404, 'Test series not found');
  await logAction({ actor: req.user.id, action: 'content.unpublished', entityType: 'TestSeries', entityId: series._id });
  res.json({ series });
});

exports.createTest = wrap(async (req, res) => {
  if (!isId(req.body.series) || !(await TestSeries.exists({ _id: req.body.series }))) throw new ApiError(400, 'series must be an existing TestSeries id');
  const test = await Test.create({ series: req.body.series, createdBy: req.user.id, title: req.body.title, durationMinutes: req.body.durationMinutes, marksPerQuestion: req.body.marksPerQuestion, negativeMarks: req.body.negativeMarks, allowedAttempts: req.body.allowedAttempts, order: req.body.order, isPreview: req.body.isPreview });
  res.status(201).json({ test });
});
exports.updateTest = wrap(async (req, res) => {
  const fields = ['series', 'title', 'durationMinutes', 'marksPerQuestion', 'negativeMarks', 'allowedAttempts', 'order', 'isPreview'];
  const input = clean(Object.fromEntries(fields.map((key) => [key, req.body[key]])));
  if (input.series !== undefined && (!isId(input.series) || !(await TestSeries.exists({ _id: input.series })))) throw new ApiError(400, 'series must be an existing TestSeries id');
  const test = await Test.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
  if (!test) throw new ApiError(404, 'Test not found');
  res.json({ test });
});
exports.deleteTest = wrap(async (req, res) => {
  const test = await getTest(req.params.id);
  await Question.deleteMany({ test: test._id });
  await test.deleteOne();
  res.json({ message: 'Test deleted' });
});

function questionInput(body, testId) {
  return { test: testId || body.test, text: body.text, options: body.options, correctOption: body.correctOption, explanation: body.explanation, topic: body.topic, difficulty: body.difficulty };
}
function validateQuestion(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new ApiError(400, 'Each question must be an object');
  if (typeof item.text !== 'string' || !item.text.trim()) throw new ApiError(400, 'Question text is required');
  if (!Array.isArray(item.options) || item.options.length !== 4 || item.options.some((o) => typeof o !== 'string' || !o.trim())) throw new ApiError(400, 'Each question needs exactly four non-empty options');
  if (!Number.isInteger(item.correctOption) || item.correctOption < 0 || item.correctOption > 3) throw new ApiError(400, 'correctOption must be an integer from 0 to 3');
  if (item.difficulty !== undefined && !['easy', 'medium', 'hard'].includes(item.difficulty)) throw new ApiError(400, 'difficulty must be easy, medium, or hard');
}
exports.createQuestions = wrap(async (req, res) => {
  const items = Array.isArray(req.body) ? req.body : [req.body];
  if (!items.length || items.length > 500) throw new ApiError(400, 'Provide between 1 and 500 questions');
  for (const item of items) validateQuestion(item);
  const testId = req.params.testId;
  if (testId) await getTest(testId);
  for (const item of items) {
    const id = testId || item.test;
    if (!isId(id)) throw new ApiError(400, 'Each question needs a valid test id');
    if (!(await Test.exists({ _id: id }))) throw new ApiError(404, 'Test not found');
  }
  const questions = await Question.insertMany(items.map((item) => questionInput(item, testId)), { ordered: true });
  res.status(201).json({ questions });
});
exports.updateQuestion = wrap(async (req, res) => {
  const input = clean(Object.fromEntries(['text', 'options', 'correctOption', 'explanation', 'topic', 'difficulty'].map((key) => [key, req.body[key]])));
  const existing = await Question.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Question not found');
  validateQuestion({ ...existing.toObject(), ...input });
  Object.assign(existing, input);
  await existing.save();
  res.json({ question: existing });
});
exports.deleteQuestion = wrap(async (req, res) => {
  const question = await Question.findByIdAndDelete(req.params.id);
  if (!question) throw new ApiError(404, 'Question not found');
  res.json({ message: 'Question deleted' });
});

exports.importQuestions = wrap(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'CSV file is required in form field "file"');
  const test = await getTest(req.params.id);
  let records;
  try {
    records = parse(req.file.buffer, { bom: true, columns: true, skip_empty_lines: true, trim: true, relax_column_count: true });
  } catch (error) { throw new ApiError(400, `Invalid CSV: ${error.message}`); }
  const expected = ['text', 'optionA', 'optionB', 'optionC', 'optionD', 'correct', 'explanation', 'topic'];
  if (!records.length) throw new ApiError(400, 'CSV must contain a header and at least one data row');
  const headers = Object.keys(records[0]);
  if (headers.length !== expected.length || expected.some((key) => !headers.includes(key))) throw new ApiError(400, `CSV headers must be: ${expected.join(',')}`);
  const inserted = [];
  const failed = [];
  for (let i = 0; i < records.length; i += 1) {
    const row = records[i];
    const rowNumber = i + 2;
    if (Object.keys(row).length !== expected.length || Object.keys(row).includes('')) { failed.push({ row: rowNumber, reason: 'Row must contain exactly eight columns' }); continue; }
    const missing = expected.filter((key) => key !== 'topic' && (typeof row[key] !== 'string' || !row[key].trim()));
    if (missing.length) { failed.push({ row: rowNumber, reason: `Missing required value: ${missing.join(', ')}` }); continue; }
    const correct = row.correct.trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(correct)) { failed.push({ row: rowNumber, reason: 'correct must be A, B, C, or D' }); continue; }
    try {
      const question = await Question.create({ test: test._id, text: row.text, options: [row.optionA, row.optionB, row.optionC, row.optionD], correctOption: ['A', 'B', 'C', 'D'].indexOf(correct), explanation: row.explanation, topic: row.topic || 'general' });
      inserted.push(question);
    } catch (error) { failed.push({ row: rowNumber, reason: error.message }); }
  }
  res.status(200).json({ inserted: inserted.length, failed });
});

exports.listSeries = wrap(async (req, res) => {
  const filter = { status: 'published' };
  if (req.query.branch === 'common') filter.branch = null;
  else if (req.query.branch) {
    const branch = await Branch.findOne({ slug: req.query.branch }).select('_id');
    if (!branch) throw new ApiError(400, 'Unknown branch slug');
    filter.branch = branch._id;
  }
  for (const key of ['category', 'accessType']) if (req.query[key]) filter[key] = req.query[key];
  if (req.query.company) filter.companyTags = req.query.company.toLowerCase();
  if (req.query.tag) filter.tags = req.query.tag.toLowerCase();
  if (req.query.year) filter.$and = [{ $or: [{ yearFrom: { $exists: false } }, { yearFrom: { $lte: Number(req.query.year) } }] }, { $or: [{ yearTo: { $exists: false } }, { yearTo: { $gte: Number(req.query.year) } }] }];
  if (req.query.goal) filter.$or = [{ goals: req.query.goal }, { goals: { $size: 0 } }];
  if (req.query.q) filter.$text = { $search: req.query.q };
  const page = Number(req.query.page || 1), limit = Number(req.query.limit || 20);
  const [testSeries, total] = await Promise.all([
    TestSeries.find(filter).sort(req.query.q ? { score: { $meta: 'textScore' }, order: 1 } : { order: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('branch', 'name slug'),
    TestSeries.countDocuments(filter)
  ]);
  res.json({ testSeries, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
exports.getSeries = wrap(async (req, res) => {
  const series = await TestSeries.findOne({ slug: req.params.slug, status: 'published' }).populate('branch', 'name slug');
  if (!series) throw new ApiError(404, 'Test series not found');
  const tests = await Test.find({ series: series._id }).sort({ order: 1 }).select('_id title durationMinutes isPreview');
  const ids = tests.map((test) => test._id);
  const counts = await Question.aggregate([{ $match: { test: { $in: ids } } }, { $group: { _id: '$test', count: { $sum: 1 } } }]);
  const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
  res.json({ series, tests: tests.map((test) => ({ _id: test._id, title: test.title, durationMinutes: test.durationMinutes, questionCount: countMap.get(String(test._id)) || 0, isPreview: test.isPreview })) });
});
