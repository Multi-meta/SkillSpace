const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  status: { type: String, enum: ['live', 'coming_soon'], default: 'coming_soon' },
  order: { type: Number, default: 0 },
  icon: { type: String, trim: true, maxlength: 50, default: '' }
}, { timestamps: true });

branchSchema.index({ order: 1, name: 1 });
module.exports = mongoose.model('Branch', branchSchema);
