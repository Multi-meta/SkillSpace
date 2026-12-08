const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const authRoutes = require('./routes/authRoutes');
const testRoutes = require('./routes/testRoutes');
const contentRoutes = require('./routes/contentRoutes');
const adminContentRoutes = require('./routes/adminContentRoutes');
const meRoutes = require('./routes/meRoutes');
const ApiError = require('./utils/ApiError');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/test', testRoutes);
app.use('/api', contentRoutes);
app.use('/api/admin', adminContentRoutes);
app.use('/api/me', meRoutes);

app.use((req, res, next) => {
  next(new ApiError(404, 'Route not found'));
});

app.use((error, req, res, next) => {
  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';

  if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern || {})[0];
    message = field ? `${field} already exists` : 'A record with this value already exists';
  }

  if (error.name === 'ValidationError') {
    statusCode = 400;
  }

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  }

  if (statusCode >= 500) {
    message = 'Internal server error';
  }

  res.status(statusCode).json({ message });
});

module.exports = app;
