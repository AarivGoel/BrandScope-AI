const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const LoginSession = require('../models/LoginSession');
const User = require('../models/User');
const { recordSuccessfulLogin } = require('./securityEvents');

const JWT_SECRET = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET environment variable is missing or too short (minimum 32 characters). ' +
      'Refusing to issue or verify tokens with an insecure secret.'
    );
  }
  return secret;
};
const ACTIVITY_THROTTLE_MS = 60 * 1000;

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket?.remoteAddress || '';
  return ip.slice(0, 64);
}

/**
 * Issue a JWT for a successful authentication and record a LoginSession.
 * The payload keeps the original `{ id }` shape and adds a random `sid`.
 * Tracking failures never block authentication.
 */
async function issueToken(user, req, method = 'login') {
  const sessionId = crypto.randomUUID();
  const token = jwt.sign({ id: user._id, sid: sessionId }, JWT_SECRET(), {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });

  try {
    const decoded = jwt.decode(token);
    const now = new Date();
    await LoginSession.create({
      sessionId,
      userId: user._id,
      email: user.email,
      companyName: user.companyName,
      role: user.role || 'user',
      method,
      loginAt: now,
      lastActivityAt: now,
      expiresAt: decoded?.exp ? new Date(decoded.exp * 1000) : null,
      ip: clientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 300)
    });
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now, lastActivityAt: now } });
  } catch (err) {
    console.error('[SessionTracker] Could not record session:', err.message);
  }

  // Security monitoring: record this login for the admin SIEM-lite report,
  // flagging it if the IP or time of day is unusual for this account.
  recordSuccessfulLogin({ email: user.email, req, role: user.role || 'user' });

  return token;
}

/** Throttled "last seen" update; fire-and-forget. */
function touchActivity(sessionId, userId) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - ACTIVITY_THROTTLE_MS);
  if (sessionId) {
    LoginSession.updateOne(
      { sessionId, lastActivityAt: { $lt: cutoff } },
      { $set: { lastActivityAt: now } }
    ).catch(() => {});
  }
  if (userId) {
    User.updateOne(
      { _id: userId, $or: [{ lastActivityAt: null }, { lastActivityAt: { $lt: cutoff } }] },
      { $set: { lastActivityAt: now } }
    ).catch(() => {});
  }
}

async function endSession(sessionId) {
  if (!sessionId) return false;
  const r = await LoginSession.updateOne(
    { sessionId, logoutAt: null },
    { $set: { logoutAt: new Date() } }
  );
  return r.modifiedCount > 0;
}

module.exports = { issueToken, touchActivity, endSession, JWT_SECRET };