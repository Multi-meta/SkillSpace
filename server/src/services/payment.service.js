const Enrollment = require('../models/Enrollment');

async function markPaidAndEnroll(payment, paymentId) {
  if (payment.status === 'paid') return payment;

  payment.status = 'paid';
  payment.razorpayPaymentId = paymentId;
  await payment.save();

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
  return payment;
}

module.exports = { markPaidAndEnroll };
