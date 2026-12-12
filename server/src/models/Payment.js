const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  itemType: { type: String, enum: ['course', 'testSeries', 'pass'], required: true },
  item: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'itemType' },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: { type: String, unique: true, sparse: true },
  amount: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  currency: { type: String, enum: ['INR'], default: 'INR', required: true },
  status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created', required: true }
}, { timestamps: true });

paymentSchema.index({ student: 1, createdAt: -1 });
module.exports = mongoose.model('Payment', paymentSchema);
