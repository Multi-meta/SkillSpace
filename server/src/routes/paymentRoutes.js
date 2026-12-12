const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validateRequest');
const { protect, allowRoles } = require('../middleware/auth');
const controller = require('../controllers/paymentController');

const router = express.Router();
router.use(protect, allowRoles('student'));
router.post('/create-order', [body('itemType').isIn(['course', 'testSeries', 'pass']), body('itemId').isMongoId(), validate], controller.createOrder);
router.post('/verify', [body('razorpay_order_id').isString().trim().notEmpty(), body('razorpay_payment_id').isString().trim().notEmpty(), body('razorpay_signature').isHexadecimal().isLength({ min: 64, max: 64 }), validate], controller.verify);
router.get('/my', controller.myPayments);
module.exports = router;
