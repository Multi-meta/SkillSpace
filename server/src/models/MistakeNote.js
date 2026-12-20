const mongoose = require('mongoose');
const mistakeNoteSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  topic: { type: String, required: true, lowercase: true, trim: true },
  lastSelectedOption: { type: Number, min: 0, max: 3, required: true },
  timesWrong: { type: Number, min: 1, default: 1 },
  reviewed: { type: Boolean, default: false }
}, { timestamps: true });
mistakeNoteSchema.index({ student: 1, question: 1 }, { unique: true });
mistakeNoteSchema.index({ student: 1, topic: 1, reviewed: 1, updatedAt: -1 });
module.exports = mongoose.model('MistakeNote', mistakeNoteSchema);
