const crypto = require('crypto');
const mongoose = require('mongoose');
const Course = require('../models/Course');
const TestSeries = require('../models/TestSeries');
const Pass = require('../models/Pass');
const Payment = require('../models/Payment');
const razorpay = require('../config/razorpay');
const { getAccess } = require('../services/access.service');
const { markPaidAndEnroll } = require('../services/payment.service');
const ApiError = require('../utils/ApiError');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const itemModels = { course: Course, testSeries: TestSeries, pass: Pass };

exports.createOrder = wrap(async (req, res) => {
  const { itemType, itemId } = req.body;
  if (!itemModels[itemType] || !mongoose.Types.ObjectId.isValid(itemId)) throw new ApiError(400, 'itemType or itemId is invalid');
  const item = await itemModels[itemType].findById(itemId).populate(itemType === 'pass' ? [] : { path: 'branch', select: 'slug status' });
  if (!item || item.status !== 'published' || (itemType !== 'pass' && item.branch && item.branch.status !== 'live')) throw new ApiError(404, 'Published item not found');
  if (itemType !== 'pass' && item.accessType !== 'paid') throw new ApiError(400, 'Only paid items can be purchased');
  if ((await getAccess(req.user, itemType, item)).allowed) throw new ApiError(409, 'You already have access to this item');
  const amount = item.price;
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new ApiError(400, 'Item price is invalid');

  const order = await razorpay.orders.create({
    amount,
    currency: 'INR',
    receipt: `ss_${new mongoose.Types.ObjectId().toString()}`,
    notes: { studentId: req.user.id, itemType, itemId: item._id.toString() }
  });
  await Payment.create({ student: req.user.id, itemType, item: item._id, razorpayOrderId: order.id, amount, currency: 'INR', status: 'created' });
  res.status(201).json({ orderId: order.id, amount, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID });
});

exports.verify = wrap(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const payment = await Payment.findOne({ razorpayOrderId: orderId, student: req.user.id });
  if (!payment) throw new ApiError(404, 'Payment order not found');
  if (payment.status === 'paid') {
    if (payment.razorpayPaymentId !== paymentId) throw new ApiError(400, 'Payment does not match this order');
    return res.json({ message: 'Payment verified', payment });
  }
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest();
  let supplied;
  try { supplied = Buffer.from(signature, 'hex'); } catch { supplied = Buffer.alloc(0); }
  if (!/^[a-f0-9]+$/i.test(signature) || expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) throw new ApiError(400, 'Invalid payment signature');
  await markPaidAndEnroll(payment, paymentId);
  res.json({ message: 'Payment verified', payment });
});

exports.myPayments = wrap(async (req, res) => {
  const payments = await Payment.find({ student: req.user.id }).sort({ createdAt: -1 }).lean();
  const itemsByType = await Promise.all(Object.entries(itemModels).map(async ([itemType, Model]) => {
    const ids = payments.filter((payment) => payment.itemType === itemType).map((payment) => payment.item);
    const items = await Model.find({ _id: { $in: ids } }).select('name title slug').lean();
    return items.map((item) => [String(item._id), { _id: item._id, name: item.name || item.title, slug: item.slug }]);
  }));
  const itemById = new Map(itemsByType.flat());
  res.json({ payments: payments.map((payment) => ({ ...payment, item: itemById.get(String(payment.item)) || null })) });
});

exports.webhook = async (req, res) => {
  const signature = req.get('X-Razorpay-Signature') || '';
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !Buffer.isBuffer(req.body) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }
  const expected = crypto.createHmac('sha256', secret).update(req.body).digest();
  const supplied = Buffer.from(signature, 'hex');
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }
  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ message: 'Invalid webhook payload' });
  }
  try {
    const paymentEntity = event.payload?.payment?.entity;
    const orderEntity = event.payload?.order?.entity;
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const orderId = paymentEntity?.order_id || orderEntity?.id;
      const paymentId = paymentEntity?.id || orderEntity?.payments?.[0]?.id;
      if (orderId && paymentId) {
        const payment = await Payment.findOne({ razorpayOrderId: orderId });
        if (payment) await markPaidAndEnroll(payment, paymentId);
      }
    } else if (event.event === 'payment.failed' && paymentEntity?.order_id) {
      await Payment.updateOne({ razorpayOrderId: paymentEntity.order_id, status: 'created' }, { $set: { status: 'failed' } });
    }
    return res.sendStatus(200);
  } catch (error) {
    return res.status(500).json({ message: 'Webhook processing failed' });
  }
};
