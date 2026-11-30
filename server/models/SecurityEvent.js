const mongoose = require('mongoose');

const securityEventSchema = new mongoose.Schema({
  // What happened.
  type: {
    type: String,
    enum: ['login_success', 'login_failed', 'lockout'],
    required: true,
    index: true
  },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  email: { type: String, lowercase: true, trim: true, index: true },
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  // Automatic flags on a login_success event, e.g. 'new_ip', 'unusual_time'.
  flags: { type: [String], default: [] },
  details: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, index: true }
});

module.exports = mongoose.model('SecurityEvent', securityEventSchema);