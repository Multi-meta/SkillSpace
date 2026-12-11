const mongoose = require('mongoose');
const enrollmentSchema = new mongoose.Schema({ student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, itemType: { type: String, enum: ['course', 'testSeries', 'pass'], required: true }, item: { type: mongoose.Schema.Types.ObjectId, required: true, ref: function itemModel() { return { course: 'Course', testSeries: 'TestSeries', pass: 'Pass' }[this.itemType]; } }, source: { type: String, enum: ['free', 'paid'], required: true }, payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' }, expiresAt: { type: Date, default: null } }, { timestamps: true });
enrollmentSchema.index({ student: 1, itemType: 1, item: 1 }, { unique: true });
module.exports = mongoose.model('Enrollment', enrollmentSchema);
