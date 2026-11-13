
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load environment variables
dotenv.config();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Import routes
const authRoutes = require('./routes/auth');
const companyRoutes = require('./routes/company');
const ctrRoutes = require('./routes/ctr');
const brandRoutes = require('./routes/brand');
const historyRoutes = require('./routes/history');
const insightsRoutes = require('./routes/insights');
const pdfRoutes = require('./routes/pdf');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 5001;

// Allowed frontend origins
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://brandscope-ai.vercel.app',
  'https://brandscopeai.co.in',
  'https://www.brandscopeai.co.in',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002'
]
  .filter(Boolean)
  .map(origin => origin.replace(/\/$/, ''));

// CORS configuration
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error(`Not allowed by CORS: ${origin}`)
    );
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({
  extended: true,
  limit: '50mb'
}));

// Static uploads
app.use('/uploads', express.static(uploadsDir));

// MongoDB connection
mongoose.connect(
  process.env.MONGODB_URI || 'mongodb://localhost:27017/brandscope'
)
.then(() => {
  console.log('MongoDB connected successfully');
})
.catch((err) => {
  console.error('MongoDB connection error:', err.message);
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/ctr', ctrRoutes);
app.use('/api/brand', brandRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    module: 'BrandScope AI Backend',
    version: '1.0.0',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`BrandScope AI Server running on port ${PORT}`);
});

module.exports = app;