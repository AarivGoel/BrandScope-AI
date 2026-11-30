const SecurityEvent = require('../models/SecurityEvent');

const BASELINE_MIN_EVENTS = 3; // need at least this many past successful logins before judging "unusual time"
const UNUSUAL_HOUR_WINDOW = 3; // hours either side counts as "normal"

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket?.remoteAddress || '';
  return ip.slice(0, 64);
}

async function recordFailedLogin({ email, req, role = 'user', details = '' }) {
  try {
    await SecurityEvent.create({
      type: 'login_failed',
      role,
      email: String(email || '').toLowerCase(),
      ip: clientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
      details
    });
  } catch (err) {
    console.error('[SecurityEvents] Could not log failed login:', err.message);
  }
}

async function recordLockout({ email, req, role = 'user' }) {
  try {
    await SecurityEvent.create({
      type: 'lockout',
      role,
      email: String(email || '').toLowerCase(),
      ip: clientIp(req),
      userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
      details: 'Too many failed attempts; temporary lockout triggered'
    });
  } catch (err) {
    console.error('[SecurityEvents] Could not log lockout:', err.message);
  }
}

/**
 * Records a successful login, flagging it if the IP has never been used by this
 * email before, or the time of day is unusual compared to that email's own login
 * history. Needs at least BASELINE_MIN_EVENTS past successful logins before it
 * will ever flag a time as unusual, so a brand-new account's first few logins
 * are never incorrectly flagged for having "no history".
 */
async function recordSuccessfulLogin({ email, req, role = 'user' }) {
  try {
    const normalizedEmail = String(email || '').toLowerCase();
    const ip = clientIp(req);
    const now = new Date();

    const past = await SecurityEvent.find({ type: 'login_success', email: normalizedEmail, role })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('ip createdAt')
      .lean();

    const flags = [];

    const seenIps = new Set(past.map(p => p.ip).filter(Boolean));
    if (past.length > 0 && !seenIps.has(ip)) {
      flags.push('new_ip');
    }

    if (past.length >= BASELINE_MIN_EVENTS) {
      const currentHour = now.getUTCHours();
      const closeToAnyPastHour = past.some(p => {
        const h = new Date(p.createdAt).getUTCHours();
        const diff = Math.min(Math.abs(h - currentHour), 24 - Math.abs(h - currentHour));
        return diff <= UNUSUAL_HOUR_WINDOW;
      });
      if (!closeToAnyPastHour) flags.push('unusual_time');
    }

    await SecurityEvent.create({
      type: 'login_success',
      role,
      email: normalizedEmail,
      ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
      flags
    });
  } catch (err) {
    console.error('[SecurityEvents] Could not log successful login:', err.message);
  }
}

module.exports = { recordFailedLogin, recordLockout, recordSuccessfulLogin };