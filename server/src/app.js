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
const testSeriesRoutes = require('./routes/testSeriesRoutes');
const adminTestRoutes = require('./routes/adminTestRoutes');
const accessRoutes = require('./routes/accessRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const attemptRoutes = require('./routes/attemptRoutes');
const adminRoutes = require('./routes/adminRoutes');
const learningRoutes = require('./routes/learningRoutes');
const roadmapRoutes = require('./routes/roadmapRoutes');
const trackRoutes = require('./routes/trackRoutes');
const ApiError = require('./utils/ApiError');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), require('./controllers/paymentController').webhook);
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/test', testRoutes);
app.use('/api', contentRoutes);
app.use('/api/test-series', testSeriesRoutes);
app.use('/api/admin', adminContentRoutes);
app.use('/api/admin', adminTestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/me', meRoutes);
app.use('/api', accessRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api', attemptRoutes);
app.use('/api', learningRoutes);
app.use('/api/roadmap', roadmapRoutes);
app.use('/api/tracks', trackRoutes);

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

  if (error.name === 'MulterError') {
    statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = error.code === 'LIMIT_FILE_SIZE' ? 'CSV file must be 1 MB or smaller' : 'Invalid file upload';
  }

  if (statusCode >= 500) {
    message = 'Internal server error';
  }

  res.status(statusCode).json({ message });
});

module.exports = app;
