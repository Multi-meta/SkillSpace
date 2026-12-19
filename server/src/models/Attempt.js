const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  selectedOption: { type: Number, min: 0, max: 3, validate: Number.isInteger }
}, { _id: false });

const attemptSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  attemptNumber: { type: Number, required: true, min: 1 },
  startedAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  status: { type: String, enum: ['in_progress', 'submitted', 'expired'], default: 'in_progress', required: true },
  questionOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true }],
  answers: [answerSchema],
  score: { type: Number, default: 0 },
  correct: { type: Number, default: 0 },
  wrong: { type: Number, default: 0 },
  unanswered: { type: Number, default: 0 },
  submittedAt: Date,
  timeTakenSec: { type: Number, default: 0, min: 0 },
  tabSwitches: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

attemptSchema.index({ student: 1, test: 1, attemptNumber: 1 }, { unique: true });
attemptSchema.index({ test: 1, score: -1 });
module.exports = mongoose.model('Attempt', attemptSchema);
