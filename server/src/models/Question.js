const mongoose = require('mongoose');
const questionSchema = new mongoose.Schema({
  test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  text: { type: String, required: true, trim: true, maxlength: 10000 },
  options: { type: [{ type: String, required: true, trim: true, maxlength: 2000 }], validate: { validator: (items) => items.length === 4, message: 'Exactly four options are required' } },
  correctOption: { type: Number, required: true, min: 0, max: 3, validate: Number.isInteger },
  explanation: { type: String, trim: true, maxlength: 10000, default: '' },
  topic: { type: String, lowercase: true, trim: true, default: 'general', maxlength: 100 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'] }
}, { timestamps: true });
questionSchema.index({ test: 1 });
module.exports = mongoose.model('Question', questionSchema);
