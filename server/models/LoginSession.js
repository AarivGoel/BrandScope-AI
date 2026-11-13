const mongoose = require('mongoose');

/**
 * One document per successful authentication (login or registration).
 * Stores only non-secret metadata: never the password, JWT or JWT secret.
 * `sessionId` is a random identifier embedded in the JWT payload; on its own it
 * cannot be used to authenticate because the JWT signature is still required.
 */
const loginSessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  email: { type: String, default: '' },
  companyName: { type: String, default: '' },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  method: { type: String, enum: ['login', 'register'], default: 'login' },
  loginAt: { type: Date, default: Date.now, index: true },
  lastActivityAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: null },
  logoutAt: { type: Date, default: null },
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' }
});

loginSessionSchema.index({ role: 1, loginAt: -1 });

module.exports = mongoose.model('LoginSession', loginSessionSchema);