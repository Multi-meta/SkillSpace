const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  videoUrl: { type: String, trim: true, default: '' },
  notes: { type: String, trim: true, default: '' },
  durationMin: { type: Number, min: 0, default: 0 },
  order: { type: Number, default: 0 },
  isPreview: { type: Boolean, default: false }
}, { timestamps: true });

lessonSchema.index({ course: 1, order: 1 });
module.exports = mongoose.model('Lesson', lessonSchema);
