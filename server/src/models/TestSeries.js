const mongoose = require('mongoose');

const testSeriesSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  category: { type: String, required: true, enum: ['academics', 'placement', 'gate', 'psu'] },
  accessType: { type: String, required: true, enum: ['free', 'paid'] },
  price: { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: 'Price must be an integer number of paise' } },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
  tags: [{ type: String, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ }],
  companyTags: [{ type: String, lowercase: true, trim: true, match: /^[a-z0-9-]+$/ }],
  yearFrom: { type: Number, min: 1, max: 4 }, yearTo: { type: Number, min: 1, max: 4 },
  goals: [{ type: String, enum: ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies'] }],
  order: { type: Number, default: 0 }, status: { type: String, enum: ['draft', 'published'], default: 'draft' }
}, { timestamps: true });

testSeriesSchema.pre('validate', function validatePriceAndYears(next) {
  if (this.accessType === 'free' && this.price !== 0) this.invalidate('price', 'Free test series must have a price of 0');
  if (this.accessType === 'paid' && (!Number.isSafeInteger(this.price) || this.price <= 0)) this.invalidate('price', 'Paid test series must have a positive integer price in paise');
  if (this.yearFrom != null && this.yearTo != null && this.yearFrom > this.yearTo) this.invalidate('yearTo', 'yearTo must be greater than or equal to yearFrom');
  next();
});
testSeriesSchema.index({ title: 'text', description: 'text' });
testSeriesSchema.index({ status: 1, branch: 1, category: 1 });
module.exports = mongoose.model('TestSeries', testSeriesSchema);
