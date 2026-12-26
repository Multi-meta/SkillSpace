const mongoose = require('mongoose');
const Test = require('../models/Test');
const TestSeries = require('../models/TestSeries');
const Question = require('../models/Question');
const Attempt = require('../models/Attempt');
const { canTakeTest } = require('../services/access.service');
const { calculateScore } = require('../services/score.service');
const ApiError = require('../utils/ApiError');
const cache = require('../utils/cache');
const { recordMistakes } = require('../services/mistake.service');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const validId = (id) => mongoose.Types.ObjectId.isValid(id);
const GRACE_MS = 5000;
const MIN_ALLOWED_ATTEMPTS = 5;

async function loadTest(id) {
  if (!validId(id)) throw new ApiError(400, 'Test id is invalid');
  const test = await Test.findById(id);
  if (!test) throw new ApiError(404, 'Test not found');
  const series = await TestSeries.findById(test.series);
  if (!series || series.status !== 'published') throw new ApiError(404, 'Test not found');
  return { test, series };
}

async function assertAccess(user, test, series) {
  if (!(await canTakeTest(user, test, series))) throw new ApiError(403, 'You do not have access to this test');
}

async function scoreAttempt(attempt, status, now = new Date()) {
  const questions = await Question.find({ _id: { $in: attempt.questionOrder } }).select('_id correctOption').lean();
  const test = await Test.findById(attempt.test).select('marksPerQuestion negativeMarks').lean();
  if (!test) throw new ApiError(404, 'Test not found');
  const scored = calculateScore(questions, attempt.answers, test.marksPerQuestion, test.negativeMarks);
  attempt.status = status;
  attempt.score = scored.score;
  attempt.correct = scored.correct;
  attempt.wrong = scored.wrong;
  attempt.unanswered = scored.unanswered;
  attempt.submittedAt = now;
  attempt.timeTakenSec = Math.max(0, Math.min(Math.floor((now - attempt.startedAt) / 1000), Math.floor((attempt.endsAt - attempt.startedAt) / 1000)));
  await attempt.save();
  try {
    await recordMistakes(attempt);
  } catch (error) {
    console.error('Could not record mistake notes for submitted attempt:', error);
  }
  cache.clear(`leaderboard:${attempt.test}`);
  return attempt;
}

async function finishIfExpired(attempt) {
  if (attempt.status === 'in_progress' && Date.now() > new Date(attempt.endsAt).getTime() + GRACE_MS) {
    await scoreAttempt(attempt, 'expired');
  }
  return attempt;
}

async function questionsFor(order, withAnswers = false) {
  const docs = await Question.find({ _id: { $in: order } }).lean();
  const map = new Map(docs.map((q) => [String(q._id), q]));
  return order.map((id) => {
    const q = map.get(String(id));
    if (!q) return null;
    return withAnswers ? q : { _id: q._id, text: q.text, options: q.options, topic: q.topic, difficulty: q.difficulty };
  }).filter(Boolean);
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

exports.getTest = wrap(async (req, res) => {
  const { test, series } = await loadTest(req.params.id);
  await assertAccess(req.user, test, series);
  const [questionCount, myAttemptsCount] = await Promise.all([
    Question.countDocuments({ test: test._id }),
    Attempt.countDocuments({ student: req.user.id, test: test._id })
  ]);
  res.json({ test: { _id: test._id, title: test.title, durationMinutes: test.durationMinutes, marksPerQuestion: test.marksPerQuestion, negativeMarks: test.negativeMarks, questionCount, maxScore: questionCount * test.marksPerQuestion, myAttemptsCount, allowedAttempts: Math.max(MIN_ALLOWED_ATTEMPTS, Number(test.allowedAttempts) || 1) } });
});

exports.myAttempts = wrap(async (req, res) => {
  const attempts = await Attempt.find({ student: req.user.id })
    .sort({ createdAt: -1 })
    .populate({ path: 'test', select: 'title series marksPerQuestion', populate: { path: 'series', select: 'title slug' } })
    .lean();
  const testIds = attempts.filter((attempt) => attempt.test).map((attempt) => attempt.test._id);
  const questionCounts = await Question.aggregate([{ $match: { test: { $in: testIds } } }, { $group: { _id: '$test', count: { $sum: 1 } } }]);
  const countByTest = new Map(questionCounts.map((row) => [String(row._id), row.count]));
  res.json({ attempts: attempts.filter((attempt) => attempt.test).map((attempt) => ({
    _id: attempt._id,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    score: attempt.score,
    correct: attempt.correct,
    wrong: attempt.wrong,
    unanswered: attempt.unanswered,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    timeTakenSec: attempt.timeTakenSec,
    test: { _id: attempt.test._id, title: attempt.test.title, maxScore: (countByTest.get(String(attempt.test._id)) || 0) * (attempt.test.marksPerQuestion || 0) },
    series: attempt.test.series ? { title: attempt.test.series.title, slug: attempt.test.series.slug } : null
  })) });
});

exports.startAttempt = wrap(async (req, res) => {
  const { test, series } = await loadTest(req.params.id);
  await assertAccess(req.user, test, series);
  let existing = await Attempt.findOne({ student: req.user.id, test: test._id, status: 'in_progress' }).sort({ attemptNumber: -1 });
  if (existing) {
    await finishIfExpired(existing);
    if (existing.status === 'in_progress') {
      return res.json({ attemptId: existing._id, endsAt: existing.endsAt, serverTime: new Date(), questions: await questionsFor(existing.questionOrder) });
    }
  }
  const attemptNumber = (await Attempt.countDocuments({ student: req.user.id, test: test._id })) + 1;
  const allowedAttempts = Math.max(MIN_ALLOWED_ATTEMPTS, Number(test.allowedAttempts) || 1);
  if (attemptNumber > allowedAttempts) throw new ApiError(403, 'Allowed attempts have been used');
  const questions = await Question.find({ test: test._id }).select('_id').lean();
  if (!questions.length) throw new ApiError(400, 'This test has no questions');
  const now = new Date();
  let attempt;
  try {
    attempt = await Attempt.create({ student: req.user.id, test: test._id, attemptNumber, startedAt: now, endsAt: new Date(now.getTime() + test.durationMinutes * 60000), questionOrder: shuffle(questions.map((q) => q._id)) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const concurrent = await Attempt.findOne({ student: req.user.id, test: test._id, status: 'in_progress' }).sort({ attemptNumber: -1 });
    if (!concurrent) throw error;
    await finishIfExpired(concurrent);
    if (concurrent.status !== 'in_progress') throw error;
    return res.json({ attemptId: concurrent._id, endsAt: concurrent.endsAt, serverTime: new Date(), questions: await questionsFor(concurrent.questionOrder) });
  }
  res.status(201).json({ attemptId: attempt._id, endsAt: attempt.endsAt, serverTime: now, questions: await questionsFor(attempt.questionOrder) });
});

async function getOwnedAttempt(id, userId) {
  if (!validId(id)) throw new ApiError(400, 'Attempt id is invalid');
  const attempt = await Attempt.findOne({ _id: id, student: userId });
  if (!attempt) throw new ApiError(404, 'Attempt not found');
  await finishIfExpired(attempt);
  return attempt;
}

async function getViewableAttempt(id, user) {
  if (!validId(id)) throw new ApiError(400, 'Attempt id is invalid');
  const attempt = await Attempt.findById(id);
  if (!attempt) throw new ApiError(404, 'Attempt not found');
  const test = await Test.findById(attempt.test).select('createdBy');
  const isOwner = String(attempt.student) === String(user.id);
  const isCreator = test?.createdBy && String(test.createdBy) === String(user.id);
  if (user.role !== 'admin' && !isOwner && !isCreator) throw new ApiError(403, 'You do not have permission to view this attempt');
  await finishIfExpired(attempt);
  return attempt;
}

exports.saveAnswer = wrap(async (req, res) => {
  const { questionId, selectedOption } = req.body || {};
  if (!validId(questionId)) throw new ApiError(400, 'questionId must be valid');
  if (selectedOption !== null && (!Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption > 3)) throw new ApiError(400, 'selectedOption must be an integer from 0 to 3 or null');
  const attempt = await getOwnedAttempt(req.params.id, req.user.id);
  if (attempt.status !== 'in_progress') throw new ApiError(409, 'Attempt is no longer in progress');
  if (Date.now() > new Date(attempt.endsAt).getTime() + GRACE_MS) { await finishIfExpired(attempt); throw new ApiError(409, 'Test time has ended'); }
  if (!attempt.questionOrder.some((id) => String(id) === String(questionId))) throw new ApiError(400, 'Question does not belong to this attempt');
  if (selectedOption === null) attempt.answers = attempt.answers.filter((a) => String(a.question) !== String(questionId));
  else {
    const current = attempt.answers.find((a) => String(a.question) === String(questionId));
    if (current) current.selectedOption = selectedOption;
    else attempt.answers.push({ question: questionId, selectedOption });
  }
  await attempt.save();
  res.json({ message: 'Answer saved' });
});

exports.submitAttempt = wrap(async (req, res) => {
  const attempt = await getOwnedAttempt(req.params.id, req.user.id);
  if (attempt.status === 'in_progress') {
    const late = Date.now() > new Date(attempt.endsAt).getTime() + GRACE_MS;
    await scoreAttempt(attempt, late ? 'expired' : 'submitted');
  }
  const best = await Attempt.findOne({ student: req.user.id, test: attempt.test, status: { $in: ['submitted', 'expired'] } }).sort({ score: -1 }).select('score').lean();
  res.json({ attemptId: attempt._id, status: attempt.status, score: attempt.score, currentScore: best?.score ?? attempt.score, correct: attempt.correct, wrong: attempt.wrong, unanswered: attempt.unanswered, submittedAt: attempt.submittedAt, timeTakenSec: attempt.timeTakenSec });
});

exports.getAttempt = wrap(async (req, res) => {
  const attempt = await getViewableAttempt(req.params.id, req.user);
  const questions = await questionsFor(attempt.questionOrder, attempt.status !== 'in_progress');
  if (attempt.status === 'in_progress') return res.json({ attemptId: attempt._id, status: attempt.status, endsAt: attempt.endsAt, serverTime: new Date(), questions, answers: attempt.answers.map((a) => ({ question: a.question, selectedOption: a.selectedOption })) });
  const answers = new Map(attempt.answers.map((a) => [String(a.question), a.selectedOption]));
  return res.json({ attemptId: attempt._id, status: attempt.status, score: attempt.score, correct: attempt.correct, wrong: attempt.wrong, unanswered: attempt.unanswered, submittedAt: attempt.submittedAt, timeTakenSec: attempt.timeTakenSec, questions: questions.map((q) => ({ _id: q._id, text: q.text, options: q.options, myAnswer: answers.has(String(q._id)) ? answers.get(String(q._id)) : null, correctOption: q.correctOption, explanation: q.explanation })) });
});

exports.leaderboard = wrap(async (req, res) => {
  const { test, series } = await loadTest(req.params.id);
  await assertAccess(req.user, test, series);
  const key = `leaderboard:${test._id}`;
  let rows = cache.get(key);
  if (!rows) {
    rows = await Attempt.aggregate([
      { $match: { test: test._id, status: { $in: ['submitted', 'expired'] } } },
      { $sort: { score: -1, timeTakenSec: 1, submittedAt: 1, _id: 1 } },
      { $group: { _id: '$student', score: { $first: '$score' }, timeTakenSec: { $first: '$timeTakenSec' } } },
      { $sort: { score: -1, timeTakenSec: 1, _id: 1 } },
      { $limit: 20 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'student' } },
      { $unwind: '$student' },
      { $project: { _id: 0, studentId: '$_id', name: '$student.name', score: 1, timeTakenSec: 1 } }
    ]);
    rows = cache.set(key, rows);
  }
  let own = rows.find((row) => String(row.studentId) === String(req.user.id));
  if (!own) {
    const best = await Attempt.aggregate([
      { $match: { test: test._id, student: new mongoose.Types.ObjectId(req.user.id), status: { $in: ['submitted', 'expired'] } } },
      { $sort: { score: -1, timeTakenSec: 1 } }, { $limit: 1 },
      { $project: { _id: 0, score: 1, timeTakenSec: 1 } }
    ]);
    if (best.length) {
      const rankCount = await Attempt.aggregate([
        { $match: { test: test._id, status: { $in: ['submitted', 'expired'] } } },
        { $sort: { score: -1, timeTakenSec: 1 } },
        { $group: { _id: '$student', score: { $first: '$score' }, timeTakenSec: { $first: '$timeTakenSec' } } },
        { $match: { $or: [{ score: { $gt: best[0].score } }, { score: best[0].score, timeTakenSec: { $lt: best[0].timeTakenSec } }] } },
        { $count: 'count' }
      ]);
      own = { studentId: req.user.id, name: 'You', ...best[0], rank: (rankCount[0]?.count || 0) + 1 };
    }
  }
  res.json({ leaderboard: rows.map((row, i) => ({ rank: i + 1, name: row.name, score: row.score, timeTakenSec: row.timeTakenSec })), own: own ? { rank: own.rank || rows.findIndex((r) => String(r.studentId) === String(req.user.id)) + 1, score: own.score, timeTakenSec: own.timeTakenSec } : null });
});

exports.finishIfExpired = finishIfExpired;
