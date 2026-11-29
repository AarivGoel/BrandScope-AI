const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LoginSession = require('../models/LoginSession');
const { touchActivity, endSession, JWT_SECRET } = require('../services/sessionTracker');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET());
    req.user = await User.findById(decoded.id);
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // Session tracking (tokens issued before tracking existed have no `sid` and keep working).
    if (decoded.sid) {
      const session = await LoginSession.findOne({ sessionId: decoded.sid }).select('logoutAt lastActivityAt').lean();
      if (session && session.logoutAt) {
        return res.status(401).json({ success: false, message: 'Session has ended, please log in again' });
      }
      const idleTimeoutMinutes = Number(process.env.SESSION_IDLE_TIMEOUT_MINUTES) || 30;
      if (session && session.lastActivityAt) {
        const idleMinutes = (Date.now() - new Date(session.lastActivityAt).getTime()) / 60000;
        if (idleMinutes > idleTimeoutMinutes) {
          await endSession(decoded.sid);
          return res.status(401).json({ success: false, message: 'Session expired due to inactivity, please log in again' });
        }
      }
      req.sessionId = decoded.sid;
    }
    touchActivity(req.sessionId, req.user._id);

    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
  }
};

// Must be used after `protect`. Role is read from the database, never from the token.
const requireAdmin = (req, res, next) => {
  const allowedAdminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase();
  if (!req.user || req.user.role !== 'admin' || req.user.email.toLowerCase() !== allowedAdminEmail) {
    return res.status(403).json({ success: false, message: 'Admin access denied' });
  }
  next();
};

module.exports = { protect, requireAdmin };