const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    select: false
  },
  role: {
    type: String,
    enum: ['admin', 'teacher', 'student'],
    default: 'student'
  },
  status: {
    type: String,
    enum: ['active', 'blocked'],
    default: 'active'
  },
  profile: {
    branch: {
      type: String,
      trim: true,
      lowercase: true
    },
    year: {
      type: Number,
      min: 1,
      max: 4
    },
    goal: {
      type: String,
      enum: ['mass_recruiters', 'product', 'startup', 'core', 'higher_studies']
    }
  }
}, {
  timestamps: true,
  strict: true
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

module.exports = mongoose.model('User', userSchema);
