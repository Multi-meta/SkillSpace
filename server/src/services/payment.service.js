const Enrollment = require('../models/Enrollment');
const logAction = require('./audit.service');

async function markPaidAndEnroll(payment, paymentId) {
  let becamePaid = false;
  if (payment.status !== 'paid') {
    const updated = await payment.constructor.findOneAndUpdate(
      { _id: payment._id, status: { $ne: 'paid' } },
      { $set: { status: 'paid', razorpayPaymentId: paymentId } },
      { new: true, runValidators: true }
    );
    if (updated) {
      becamePaid = true;
      payment = updated;
    } else {
      payment = await payment.constructor.findById(payment._id);
      if (!payment || payment.razorpayPaymentId !== paymentId) throw new Error('Payment does not match this order');
    }
  } else if (payment.razorpayPaymentId && payment.razorpayPaymentId !== paymentId) {
    throw new Error('Payment does not match this order');
  }

  const isPass = payment.itemType === 'pass';
  let expiresAt = null;
  if (isPass) {
    const Pass = require('../models/Pass');
    const pass = await Pass.findById(payment.item).select('validityDays');
    if (!pass) throw new Error('Paid pass no longer exists');
    expiresAt = new Date(Date.now() + pass.validityDays * 86400000);
  }

  try {
    await Enrollment.updateOne(
      { student: payment.student, itemType: payment.itemType, item: payment.item },
      { $setOnInsert: { student: payment.student, itemType: payment.itemType, item: payment.item, source: 'paid', payment: payment._id, expiresAt } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  if (becamePaid) await logAction({ action: 'payment.paid', entityType: 'Payment', entityId: payment._id, meta: { student: payment.student, itemType: payment.itemType, item: payment.item, amountPaise: payment.amount } });
  return payment;
}

module.exports = { markPaidAndEnroll };
