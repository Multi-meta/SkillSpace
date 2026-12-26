const mongoose = require('mongoose');
const testSchema = new mongoose.Schema({
  series: { type: mongoose.Schema.Types.ObjectId, ref: 'TestSeries', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  durationMinutes: { type: Number, required: true, min: 1 },
  marksPerQuestion: { type: Number, default: 4, min: 0 },
  negativeMarks: { type: Number, default: 0, min: 0 },
  allowedAttempts: { type: Number, default: 5, min: 5 },
  order: { type: Number, default: 0 },
  isPreview: { type: Boolean, default: false }
}, { timestamps: true });
testSchema.index({ series: 1, order: 1 });
module.exports = mongoose.model('Test', testSchema);
