const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  thumbnailUrl: { type: String, trim: true, default: '' },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  category: { type: String, required: true, enum: ['academics', 'placement', 'gate', 'psu', 'bridge'] },
  accessType: { type: String, required: true, enum: ['free', 'paid'] },
  price: { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: 'Price must be an integer number of paise' } },
  yearFrom: { type: Number, min: 1, max: 4 },
  yearTo: { type: Number, min: 1, max: 4 },
  goals: [{ type: String, enum: ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies'] }],
  tags: [{ type: String, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ }],
  companyTags: [{ type: String, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ }],
  order: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' }
}, { timestamps: true });

courseSchema.pre('validate', function validatePriceAndYears(next) {
  if (this.accessType === 'free' && this.price !== 0) this.invalidate('price', 'Free courses must have a price of 0');
  if (this.accessType === 'paid' && (!Number.isSafeInteger(this.price) || this.price <= 0)) this.invalidate('price', 'Paid courses must have a positive integer price in paise');
  if (this.yearFrom != null && this.yearTo != null && this.yearFrom > this.yearTo) this.invalidate('yearTo', 'yearTo must be greater than or equal to yearFrom');
  next();
});

courseSchema.index({ title: 'text', description: 'text' });
courseSchema.index({ status: 1, branch: 1, category: 1 });
module.exports = mongoose.model('Course', courseSchema);
