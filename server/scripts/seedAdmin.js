require('dotenv').config();
const bcrypt = require('bcryptjs');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('ADMIN_EMAIL must be a valid email');
  if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters');

  await connectDB();
  const existingAdmin = await User.findOne({ email, role: 'admin' });
  if (existingAdmin) {
    console.log(`Admin already exists: ${email}`);
    return;
  }
  const existingUser = await User.findOne({ email });
  if (existingUser) throw new Error('That email already belongs to a non-admin user');

  await User.create({ name: 'SkillSpace Admin', email, password, role: 'admin' });
  console.log(`Admin created: ${email}`);
}

seedAdmin()
  .catch((error) => {
    console.error(`Admin seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await require('mongoose').connection.close();
  });
