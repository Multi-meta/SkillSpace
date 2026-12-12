const Razorpay = require('razorpay');

if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured');
}
if (!process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
  throw new Error('SkillSpace accepts Razorpay test keys only (key ID must start with rzp_test_)');
}

module.exports = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});
