require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/signWebhook.js <json-file>');
  process.exit(1);
}
if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
  console.error('RAZORPAY_WEBHOOK_SECRET is not set');
  process.exit(1);
}

const body = fs.readFileSync(path.resolve(file));
try {
  JSON.parse(body.toString('utf8'));
} catch {
  console.error('Input file must contain valid JSON');
  process.exit(1);
}
const signature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
console.log(signature);
