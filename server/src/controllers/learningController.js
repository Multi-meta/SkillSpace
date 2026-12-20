const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const Attempt = require('../models/Attempt');
const MistakeNote = require('../models/MistakeNote');
const Question = require('../models/Question');
const Test = require('../models/Test');
const { canViewLesson } = require('../services/access.service');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

async function courseBySlug(slug) {
  const course = await Course.findOne({ slug, status: 'published' });
  if (!course) throw new ApiError(404, 'Course not found');
  return course;
}
exports.completeLesson = wrap(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(400, 'Lesson id is invalid');
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) throw new ApiError(404, 'Lesson not found');
  const course = await Course.findById(lesson.course);
  if (!course || course.status !== 'published') throw new ApiError(404, 'Course not found');
  if (!(await canViewLesson(req.user, lesson, course))) throw new ApiError(403, 'You do not have access to this lesson');
  const progress = await Progress.findOneAndUpdate({ student: req.user.id, course: course._id }, { $addToSet: { completedLessons: lesson._id } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  res.json({ message: 'Lesson marked complete', progress });
});
exports.getProgress = wrap(async (req, res) => {
  const course = await courseBySlug(req.params.slug);
  const [total, progress] = await Promise.all([Lesson.countDocuments({ course: course._id }), Progress.findOne({ student: req.user.id, course: course._id }).populate('lastLesson', 'title order')]);
  const completed = progress?.completedLessons.length || 0;
  res.json({ course: { title: course.title, slug: course.slug }, completed, total, percentage: total ? Math.round((completed / total) * 10000) / 100 : 0, lastLesson: progress?.lastLesson || null });
});
exports.setLastLesson = wrap(async (req, res) => {
  const course = await courseBySlug(req.params.slug);
  if (!validId(req.body.lessonId)) throw new ApiError(400, 'lessonId must be a valid lesson id');
  const lesson = await Lesson.findOne({ _id: req.body.lessonId, course: course._id });
  if (!lesson) throw new ApiError(404, 'Lesson not found in this course');
  if (!(await canViewLesson(req.user, lesson, course))) throw new ApiError(403, 'You do not have access to this lesson');
  const progress = await Progress.findOneAndUpdate({ student: req.user.id, course: course._id }, { $set: { lastLesson: lesson._id } }, { upsert: true, new: true, setDefaultsOnInsert: true }).populate('lastLesson', 'title order');
  res.json({ lastLesson: progress.lastLesson });
});
exports.topicAnalytics = wrap(async (req, res) => {
  const rows = await Attempt.aggregate([
    { $match: { student: new mongoose.Types.ObjectId(req.user.id), status: { $in: ['submitted', 'expired'] } } },
    { $unwind: '$answers' },
    { $lookup: { from: 'questions', localField: 'answers.question', foreignField: '_id', as: 'question' } },
    { $unwind: '$question' },
    { $group: { _id: '$question.topic', answered: { $sum: { $cond: [{ $ne: ['$answers.selectedOption', null] }, 1, 0] } }, correct: { $sum: { $cond: [{ $eq: ['$answers.selectedOption', '$question.correctOption'] }, 1, 0] } } } },
    { $project: { topic: '$_id', _id: 0, answered: 1, correct: 1, wrong: { $subtract: ['$answered', '$correct'] }, accuracy: { $cond: [{ $gt: ['$answered', 0] }, { $multiply: [{ $divide: ['$correct', '$answered'] }, 100] }, 0] } } },
    { $sort: { accuracy: 1, topic: 1 } }
  ]);
  const [count, totals] = await Promise.all([
    Attempt.countDocuments({ student: req.user.id, status: { $in: ['submitted', 'expired'] } }),
    rows.reduce((a, r) => ({ answered: a.answered + r.answered, correct: a.correct + r.correct }), { answered: 0, correct: 0 })
  ]);
  res.json({ attempts: count, overallAccuracy: totals.answered ? Math.round((totals.correct / totals.answered) * 10000) / 100 : 0, topics: rows.map((r) => ({ ...r, accuracy: Math.round(r.accuracy * 100) / 100 })) });
});
exports.listMistakes = wrap(async (req, res) => {
  const page = Number(req.query.page || 1), limit = Number(req.query.limit || 20);
  const filter = { student: req.user.id };
  if (req.query.topic) filter.topic = req.query.topic.toLowerCase();
  if (req.query.reviewed !== undefined) filter.reviewed = req.query.reviewed === 'true';
  const [notes, total] = await Promise.all([MistakeNote.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).populate('question', 'text options correctOption explanation').populate('test', 'title'), MistakeNote.countDocuments(filter)]);
  res.json({ mistakes: notes, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
exports.toggleReviewed = wrap(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(400, 'Mistake id is invalid');
  if (typeof req.body.reviewed !== 'boolean') throw new ApiError(400, 'reviewed must be a boolean');
  const note = await MistakeNote.findOneAndUpdate({ _id: req.params.id, student: req.user.id }, { $set: { reviewed: req.body.reviewed } }, { new: true }).populate('question', 'text options correctOption explanation');
  if (!note) throw new ApiError(404, 'Mistake note not found');
  res.json({ mistake: note });
});
exports.testAnalytics = wrap(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(400, 'Test id is invalid');
  const test = await Test.findById(req.params.id);
  if (!test) throw new ApiError(404, 'Test not found');
  const [summary, questions] = await Promise.all([
    Attempt.aggregate([{ $match: { test: test._id, status: { $in: ['submitted', 'expired'] } } }, { $group: { _id: null, attempts: { $sum: 1 }, average: { $avg: '$score' }, highest: { $max: '$score' }, lowest: { $min: '$score' } } }]),
    Attempt.aggregate([{ $match: { test: test._id, status: { $in: ['submitted', 'expired'] } } }, { $unwind: '$answers' }, { $lookup: { from: 'questions', localField: 'answers.question', foreignField: '_id', as: 'question' } }, { $unwind: '$question' }, { $group: { _id: '$question._id', text: { $first: '$question.text' }, answered: { $sum: { $cond: [{ $ne: ['$answers.selectedOption', null] }, 1, 0] } }, correct: { $sum: { $cond: [{ $eq: ['$answers.selectedOption', '$question.correctOption'] }, 1, 0] } } } }, { $project: { _id: 0, questionId: '$_id', text: 1, answered: 1, correct: 1, accuracy: { $cond: [{ $gt: ['$answered', 0] }, { $multiply: [{ $divide: ['$correct', '$answered'] }, 100] }, 0] } } }, { $sort: { text: 1 } }])
  ]);
  const attempts = summary[0]?.attempts || 0;
  res.json({ attempts, average: summary[0] ? Math.round(summary[0].average * 100) / 100 : 0, highest: summary[0]?.highest ?? null, lowest: summary[0]?.lowest ?? null, questions: questions.map((q) => ({ ...q, accuracy: Math.round(q.accuracy * 100) / 100 })) });
});
