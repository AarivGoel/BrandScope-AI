const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Company = require('../models/Company');
const Analysis = require('../models/Analysis');
const LoginSession = require('../models/LoginSession');
const { protect, requireAdmin } = require('../middleware/auth');
const { issueToken, endSession } = require('../services/sessionTracker');
const { recordFailedLogin, recordLockout } = require('../services/securityEvents');

const router = express.Router();

const TZ = process.env.ANALYTICS_TIMEZONE || 'Asia/Kolkata';
const ACTIVE_WINDOW_MIN = Number(process.env.ACTIVE_SESSION_WINDOW_MINUTES || 30);
const DAY_MS = 24 * 60 * 60 * 1000;

// Fields of a user that may leave the server. Never the password hash.
const SAFE_USER_FIELDS = { email: 1, companyName: 1, customerSegment: 1, role: 1, createdAt: 1, lastLoginAt: 1, lastActivityAt: 1 };

// ─── Helpers ────────────────────────────────────────────────────────────────

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isId = (id) => mongoose.Types.ObjectId.isValid(id);
const toInt = (v, def, min, max) => {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.min(Math.max(n, min), max);
};

function parseRange(range) {
  const map = { '7d': 7, '30d': 30, '90d': 90 };
  const days = map[range];
  if (!days) return { key: 'all', start: null, granularity: 'month' };
  const start = new Date(Date.now() - (days - 1) * DAY_MS);
  return { key: range, start: startOfDay(start), granularity: 'day', days };
}

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = (d) => dayFmt.format(d); // YYYY-MM-DD
const monthKey = (d) => dayKey(d).slice(0, 7);

// Midnight of the given date in the analytics timezone.
function startOfDay(d) {
  const guess = new Date(`${dayKey(d)}T00:00:00Z`);
  return new Date(guess.getTime() - tzOffsetMs(guess));
}

function tzOffsetMs(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(date).reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
  const asUTC = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUTC - date.getTime();
}

function bucketKeys(range, earliest) {
  const keys = [];
  const now = new Date();
  if (range.granularity === 'day') {
    for (let t = range.start.getTime(); t <= now.getTime() + DAY_MS; t += DAY_MS) {
      const k = dayKey(new Date(t));
      if (!keys.includes(k) && k <= dayKey(now)) keys.push(k);
    }
    return keys;
  }
  return monthKeys(earliest || now, now);
}

function monthKeys(from, to) {
  const keys = [];
  let [y, m] = monthKey(from).split('-').map(Number);
  const [ty, tm] = monthKey(to).split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return keys;
}

async function countByBucket(Model, match, dateField, granularity) {
  const format = granularity === 'day' ? '%Y-%m-%d' : '%Y-%m';
  const rows = await Model.aggregate([
    { $match: match },
    { $group: { _id: { $dateToString: { format, date: `$${dateField}`, timezone: TZ } }, count: { $sum: 1 } } }
  ]);
  return Object.fromEntries(rows.map(r => [r._id, r.count]));
}

function mergeSeries(keys, seriesMap) {
  return keys.map(k => {
    const row = { period: k };
    for (const [name, counts] of Object.entries(seriesMap)) row[name] = counts[k] || 0;
    return row;
  });
}

const dateMatch = (field, start) => (start ? { [field]: { $gte: start } } : {});

async function adminIds() {
  return User.find({ role: 'admin' }).distinct('_id');
}

async function earliestDate() {
  const [u, a, s] = await Promise.all([
    User.findOne({ role: { $ne: 'admin' } }).sort({ createdAt: 1 }).select('createdAt').lean(),
    Analysis.findOne().sort({ createdAt: 1 }).select('createdAt').lean(),
    LoginSession.findOne().sort({ loginAt: 1 }).select('loginAt').lean()
  ]);
  const dates = [u?.createdAt, a?.createdAt, s?.loginAt].filter(Boolean).map(d => new Date(d));
  return dates.length ? new Date(Math.min(...dates)) : new Date();
}

async function trackingSince() {
  const first = await LoginSession.findOne().sort({ loginAt: 1 }).select('loginAt').lean();
  return first ? first.loginAt : null;
}

function summarizeAnalysis(a) {
  const base = {
    _id: a._id,
    userId: a.userId,
    companyName: a.companyName,
    analysisType: a.analysisType,
    createdAt: a.createdAt
  };
  const r = a.result || {};
  if (a.analysisType === 'ctr') {
    return {
      ...base,
      model: r.model_version || 'CatBoost v5',
      input: {
        customer_segment: a.input?.customer_segment,
        campaign_goal: a.input?.campaign_goal,
        daily_budget_inr: a.input?.daily_budget_inr
      },
      summary: {
        best_platform: r.best_overall?.platform || null,
        expected_ctr_percent: r.best_overall?.expected_ctr_percent ?? null,
        recommended_time: r.best_overall?.recommended_time || null,
        platforms_ranked: Array.isArray(r.platforms) ? r.platforms.length : 0
      }
    };
  }
  return {
    ...base,
    model: 'Brand Consistency Analyzer',
    input: { referenceCount: a.input?.referenceCount ?? null, posterName: a.input?.posterName || null },
    summary: {
      overall_score: r.overall_score ?? null,
      status: r.status || null,
      deviations: Array.isArray(r.deviations) ? r.deviations.length : 0
    }
  };
}

function usageLookup(localField = '_id') {
  return {
    $lookup: {
      from: 'analyses',
      let: { uid: `$${localField}` },
      pipeline: [
        { $match: { $expr: { $eq: ['$userId', '$$uid'] } } },
        { $group: { _id: '$analysisType', count: { $sum: 1 }, last: { $max: '$createdAt' } } }
      ],
      as: 'usage'
    }
  };
}

const countOf = (type) => ({
  $sum: { $map: { input: { $filter: { input: '$usage', cond: { $eq: ['$$this._id', type] } } }, in: '$$this.count' } }
});

const usageFields = {
  analysisCount: { $sum: '$usage.count' },
  brandCount: countOf('brand_consistency'),
  ctrCount: countOf('ctr'),
  lastAnalysisAt: { $max: '$usage.last' }
};

function sessionStatusExpr(now) {
  const activeCutoff = new Date(now.getTime() - ACTIVE_WINDOW_MIN * 60 * 1000);
  return {
    $switch: {
      branches: [
        { case: { $ne: [{ $ifNull: ['$logoutAt', null] }, null] }, then: 'ended' },
        { case: { $and: [{ $ne: [{ $ifNull: ['$expiresAt', null] }, null] }, { $lt: ['$expiresAt', now] }] }, then: 'expired' },
        { case: { $gte: ['$lastActivityAt', activeCutoff] }, then: 'active' }
      ],
      default: 'idle'
    }
  };
}

function activeSessionFilter(now) {
  return {
    logoutAt: null,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    lastActivityAt: { $gte: new Date(now.getTime() - ACTIVE_WINDOW_MIN * 60 * 1000) }
  };
}

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
  console.error('[AdminRoute] Error:', err.message);
  res.status(500).json({ success: false, message: 'Admin request failed' });
});

// ─── Admin login (public endpoint, rate limited) ────────────────────────────

const failedAttempts = new Map();
const LOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

function attemptKey(req, email) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket?.remoteAddress || '';
  return `${ip}|${email}`;
}

router.post('/auth/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Please provide email and password' });
  }

  const key = attemptKey(req, email);
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (entry && entry.count >= MAX_FAILURES && now - entry.first < LOCK_WINDOW_MS) {
    recordLockout({ email, req, role: 'admin' });
    return res.status(429).json({ success: false, message: 'Too many failed attempts. Try again in 15 minutes.' });
  }

  const user = await User.findOne({ email }).select('+password');
  const ok = user && user.role === 'admin' && await user.comparePassword(password);
  if (!ok) {
    const fresh = !entry || now - entry.first >= LOCK_WINDOW_MS;
    failedAttempts.set(key, fresh ? { count: 1, first: now } : { count: entry.count + 1, first: entry.first });
    recordFailedLogin({ email, req, role: 'admin' });
    return res.status(401).json({ success: false, message: 'Invalid admin credentials' });
  }

  failedAttempts.delete(key);
  const token = await issueToken(user, req, 'login');
  res.json({ success: true, token, admin: { email: user.email, role: 'admin' } });
}));

// ─── Everything below requires a valid admin token ──────────────────────────

router.use(protect, requireAdmin);

router.get('/me', (req, res) => {
  res.json({ success: true, admin: { email: req.user.email, role: req.user.role } });
});

router.post('/auth/logout', wrap(async (req, res) => {
  await endSession(req.sessionId);
  res.json({ success: true });
}));

router.get('/filters', wrap(async (req, res) => {
  const [userSegments, companySegments, industries] = await Promise.all([
    User.distinct('customerSegment', { role: { $ne: 'admin' } }),
    Company.distinct('detectedSegment'),
    Company.distinct('industry')
  ]);
  const segments = [...new Set([...userSegments, ...companySegments, ...industries].filter(Boolean).map(s => String(s)))].sort();
  res.json({ success: true, segments });
}));

// ─── Overview ───────────────────────────────────────────────────────────────

router.get('/overview', wrap(async (req, res) => {
  const range = parseRange(req.query.range || '30d');
  const now = new Date();
  const admins = await adminIds();
  const userMatch = { role: { $ne: 'admin' } };
  const companyMatch = { userId: { $nin: admins } };
  const loginMatch = { role: 'user' };

  const [
    totalUsers, totalCompanies, newUsers, newCompanies,
    loginsInRange, loginsAllTime, activeSessions,
    brandTotal, ctrTotal, brandInRange, ctrInRange, activeUsersInRange, since, earliest
  ] = await Promise.all([
    User.countDocuments(userMatch),
    Company.countDocuments(companyMatch),
    User.countDocuments({ ...userMatch, ...dateMatch('createdAt', range.start) }),
    Company.countDocuments({ ...companyMatch, ...dateMatch('createdAt', range.start) }),
    LoginSession.countDocuments({ ...loginMatch, method: 'login', ...dateMatch('loginAt', range.start) }),
    LoginSession.countDocuments({ ...loginMatch, method: 'login' }),
    LoginSession.countDocuments({ ...loginMatch, ...activeSessionFilter(now) }),
    Analysis.countDocuments({ analysisType: 'brand_consistency' }),
    Analysis.countDocuments({ analysisType: 'ctr' }),
    Analysis.countDocuments({ analysisType: 'brand_consistency', ...dateMatch('createdAt', range.start) }),
    Analysis.countDocuments({ analysisType: 'ctr', ...dateMatch('createdAt', range.start) }),
    Analysis.distinct('userId', dateMatch('createdAt', range.start)).then(r => r.length),
    trackingSince(),
    earliestDate()
  ]);

  const keys = bucketKeys(range, earliest);
  const [regs, logins, brand, ctr] = await Promise.all([
    countByBucket(User, { ...userMatch, ...dateMatch('createdAt', range.start) }, 'createdAt', range.granularity),
    countByBucket(LoginSession, { ...loginMatch, method: 'login', ...dateMatch('loginAt', range.start) }, 'loginAt', range.granularity),
    countByBucket(Analysis, { analysisType: 'brand_consistency', ...dateMatch('createdAt', range.start) }, 'createdAt', range.granularity),
    countByBucket(Analysis, { analysisType: 'ctr', ...dateMatch('createdAt', range.start) }, 'createdAt', range.granularity)
  ]);

  // Recent activity feed built from real records only.
  const [recentAnalyses, recentUsers, recentLogins] = await Promise.all([
    Analysis.find().sort({ createdAt: -1 }).limit(10).select('companyName analysisType createdAt result.overall_score result.status result.best_overall.platform').lean(),
    User.find(userMatch).sort({ createdAt: -1 }).limit(10).select('email companyName createdAt').lean(),
    LoginSession.find({ ...loginMatch, method: 'login' }).sort({ loginAt: -1 }).limit(10).select('email companyName loginAt').lean()
  ]);
  const activity = [
    ...recentAnalyses.map(a => ({
      type: a.analysisType === 'ctr' ? 'ctr_prediction' : 'brand_analysis',
      at: a.createdAt,
      title: a.analysisType === 'ctr' ? 'CTR prediction completed' : 'Brand consistency analysis completed',
      subject: a.companyName,
      detail: a.analysisType === 'ctr'
        ? (a.result?.best_overall?.platform ? `Best platform: ${a.result.best_overall.platform}` : '')
        : (a.result?.overall_score != null ? `Score ${a.result.overall_score} · ${a.result.status || ''}` : '')
    })),
    ...recentUsers.map(u => ({ type: 'registration', at: u.createdAt, title: 'New registration', subject: u.companyName, detail: u.email })),
    ...recentLogins.map(l => ({ type: 'login', at: l.loginAt, title: 'Successful login', subject: l.companyName, detail: l.email }))
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 15);

  res.json({
    success: true,
    range: range.key,
    granularity: range.granularity,
    activeWindowMinutes: ACTIVE_WINDOW_MIN,
    loginTrackingSince: since,
    stats: {
      totalUsers, totalCompanies, newUsers, newCompanies,
      loginsInRange, loginsAllTime, activeSessions,
      brandTotal, ctrTotal, brandInRange, ctrInRange,
      totalAnalyses: brandTotal + ctrTotal,
      analysesInRange: brandInRange + ctrInRange,
      activeUsersInRange
    },
    series: mergeSeries(keys, { registrations: regs, logins, brand, ctr }),
    activity
  });
}));

// ─── Companies ──────────────────────────────────────────────────────────────

const COMPANY_SORTS = { companyName: 'companyName', createdAt: 'createdAt', analyses: 'analysisCount', lastActivity: 'lastActivity', segment: 'detectedSegment' };

router.get('/companies', wrap(async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 100000);
  const limit = toInt(req.query.limit, 20, 1, 100);
  const sortField = COMPANY_SORTS[req.query.sort] || 'createdAt';
  const order = req.query.order === 'asc' ? 1 : -1;
  const admins = await adminIds();

  const match = { userId: { $nin: admins } };
  if (req.query.segment && req.query.segment !== 'all') {
    const re = new RegExp(`^${escapeRegex(req.query.segment)}$`, 'i');
    match.$or = [{ detectedSegment: re }, { industry: re }];
  }

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', pipeline: [{ $project: SAFE_USER_FIELDS }], as: 'user' } },
    { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } }
  ];
  if (req.query.search) {
    const re = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
    pipeline.push({ $match: { $or: [{ companyName: re }, { 'user.email': re }, { industry: re }, { website: re }] } });
  }
  pipeline.push(
    usageLookup('userId'),
    { $addFields: usageFields },
    { $addFields: { lastActivity: { $max: ['$lastAnalysisAt', '$user.lastActivityAt', '$user.lastLoginAt'] } } }
  );
  if (req.query.usage === 'active') pipeline.push({ $match: { analysisCount: { $gt: 0 } } });
  if (req.query.usage === 'inactive') pipeline.push({ $match: { analysisCount: 0 } });
  pipeline.push(
    { $project: { usage: 0, __v: 0 } },
    { $facet: { rows: [{ $sort: { [sortField]: order, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } }
  );

  const [out] = await Company.aggregate(pipeline);
  const total = out.total[0]?.n || 0;
  res.json({ success: true, companies: out.rows, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
}));

async function userUsage(userId) {
  const rows = await Analysis.aggregate([
    { $match: { userId } },
    { $group: { _id: '$analysisType', count: { $sum: 1 }, first: { $min: '$createdAt' }, last: { $max: '$createdAt' } } }
  ]);
  const get = (t) => rows.find(r => r._id === t) || { count: 0, first: null, last: null };
  const brand = get('brand_consistency');
  const ctr = get('ctr');
  return {
    brandCount: brand.count, ctrCount: ctr.count, analysisCount: brand.count + ctr.count,
    brandLastAt: brand.last, ctrLastAt: ctr.last,
    firstAnalysisAt: [brand.first, ctr.first].filter(Boolean).sort((a, b) => a - b)[0] || null,
    lastAnalysisAt: [brand.last, ctr.last].filter(Boolean).sort((a, b) => b - a)[0] || null
  };
}

router.get('/companies/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid company id' });
  const company = await Company.findById(req.params.id).select('-__v').lean();
  if (!company) return res.status(404).json({ success: false, message: 'Company not found' });
  const user = await User.findById(company.userId).select(SAFE_USER_FIELDS).lean();
  if (user?.role === 'admin') return res.status(404).json({ success: false, message: 'Company not found' });

  const [usage, recent, loginCount] = await Promise.all([
    userUsage(company.userId),
    Analysis.find({ userId: company.userId }).sort({ createdAt: -1 }).limit(10).lean(),
    LoginSession.countDocuments({ userId: company.userId, method: 'login' })
  ]);
  res.json({ success: true, company, user, usage, loginCount, recentAnalyses: recent.map(summarizeAnalysis) });
}));

// ─── Users ──────────────────────────────────────────────────────────────────

const USER_SORTS = { email: 'email', companyName: 'companyName', createdAt: 'createdAt', analyses: 'analysisCount', lastLoginAt: 'lastLoginAt', lastActivity: 'lastActivity' };

router.get('/users', wrap(async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 100000);
  const limit = toInt(req.query.limit, 20, 1, 100);
  const sortField = USER_SORTS[req.query.sort] || 'createdAt';
  const order = req.query.order === 'asc' ? 1 : -1;

  const match = { role: { $ne: 'admin' } };
  if (req.query.segment && req.query.segment !== 'all') {
    match.customerSegment = new RegExp(`^${escapeRegex(req.query.segment)}$`, 'i');
  }

  const pipeline = [
    { $match: match },
    { $project: { password: 0, __v: 0 } },
    { $lookup: { from: 'companies', localField: '_id', foreignField: 'userId', pipeline: [{ $project: { companyName: 1, industry: 1, website: 1, detectedSegment: 1 } }], as: 'company' } },
    { $unwind: { path: '$company', preserveNullAndEmptyArrays: true } }
  ];
  if (req.query.search) {
    const re = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
    pipeline.push({ $match: { $or: [{ email: re }, { companyName: re }, { 'company.companyName': re }] } });
  }
  pipeline.push(
    usageLookup('_id'),
    { $addFields: usageFields },
    { $addFields: { lastActivity: { $max: ['$lastAnalysisAt', '$lastActivityAt', '$lastLoginAt'] } } }
  );
  const moduleFilters = {
    brand: { brandCount: { $gt: 0 } },
    ctr: { ctrCount: { $gt: 0 } },
    both: { brandCount: { $gt: 0 }, ctrCount: { $gt: 0 } },
    none: { analysisCount: 0 },
    any: { analysisCount: { $gt: 0 } }
  };
  if (moduleFilters[req.query.module]) pipeline.push({ $match: moduleFilters[req.query.module] });
  pipeline.push(
    { $project: { usage: 0 } },
    { $facet: { rows: [{ $sort: { [sortField]: order, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } }
  );

  const [out] = await User.aggregate(pipeline);
  const total = out.total[0]?.n || 0;
  res.json({ success: true, users: out.rows, pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
}));

router.get('/users/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid user id' });
  const user = await User.findById(req.params.id).select(SAFE_USER_FIELDS).lean();
  if (!user || user.role === 'admin') return res.status(404).json({ success: false, message: 'User not found' });

  const now = new Date();
  const [company, usage, recent, sessions, loginCount] = await Promise.all([
    Company.findOne({ userId: user._id }).select('-__v').lean(),
    userUsage(user._id),
    Analysis.find({ userId: user._id }).sort({ createdAt: -1 }).limit(10).lean(),
    LoginSession.aggregate([
      { $match: { userId: user._id } },
      { $sort: { loginAt: -1 } },
      { $limit: 10 },
      { $project: { _id: 1, method: 1, loginAt: 1, lastActivityAt: 1, logoutAt: 1, expiresAt: 1, userAgent: 1, status: sessionStatusExpr(now) } }
    ]),
    LoginSession.countDocuments({ userId: user._id, method: 'login' })
  ]);
  res.json({ success: true, user, company, usage, loginCount, recentAnalyses: recent.map(summarizeAnalysis), recentSessions: sessions });
}));

// ─── Analytics & usage ──────────────────────────────────────────────────────

router.get('/analytics', wrap(async (req, res) => {
  const range = parseRange(req.query.range || '30d');
  const admins = await adminIds();
  const earliest = await earliestDate();
  const keys = bucketKeys(range, earliest);
  const userMatch = { role: { $ne: 'admin' }, ...dateMatch('createdAt', range.start) };
  const companyMatch = { userId: { $nin: admins }, ...dateMatch('createdAt', range.start) };
  const loginMatch = { role: 'user', method: 'login', ...dateMatch('loginAt', range.start) };
  const brandMatch = { analysisType: 'brand_consistency', ...dateMatch('createdAt', range.start) };
  const ctrMatch = { analysisType: 'ctr', ...dateMatch('createdAt', range.start) };

  const [users, companies, logins, brand, ctr] = await Promise.all([
    countByBucket(User, userMatch, 'createdAt', range.granularity),
    countByBucket(Company, companyMatch, 'createdAt', range.granularity),
    countByBucket(LoginSession, loginMatch, 'loginAt', range.granularity),
    countByBucket(Analysis, brandMatch, 'createdAt', range.granularity),
    countByBucket(Analysis, ctrMatch, 'createdAt', range.granularity)
  ]);

  // Monthly view (always, independent of granularity) for the selected range.
  const monthStart = range.start || earliest;
  const mKeys = monthKeys(monthStart, new Date());
  const [mUsers, mLogins, mBrand, mCtr] = await Promise.all([
    countByBucket(User, userMatch, 'createdAt', 'month'),
    countByBucket(LoginSession, loginMatch, 'loginAt', 'month'),
    countByBucket(Analysis, brandMatch, 'createdAt', 'month'),
    countByBucket(Analysis, ctrMatch, 'createdAt', 'month')
  ]);

  const [segmentRows, weekdayRows, totals, activeBrandUsers, activeCtrUsers, since] = await Promise.all([
    User.aggregate([{ $match: { role: { $ne: 'admin' } } }, { $group: { _id: '$customerSegment', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Analysis.aggregate([
      { $match: dateMatch('createdAt', range.start) },
      { $group: { _id: { $dayOfWeek: { date: '$createdAt', timezone: TZ } }, count: { $sum: 1 } } }
    ]),
    Promise.all([
      User.countDocuments(userMatch), Company.countDocuments(companyMatch), LoginSession.countDocuments(loginMatch),
      Analysis.countDocuments(brandMatch), Analysis.countDocuments(ctrMatch)
    ]),
    Analysis.distinct('userId', brandMatch).then(r => r.length),
    Analysis.distinct('userId', ctrMatch).then(r => r.length),
    trackingSince()
  ]);
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  res.json({
    success: true,
    range: range.key,
    granularity: range.granularity,
    loginTrackingSince: since,
    totals: { users: totals[0], companies: totals[1], logins: totals[2], brand: totals[3], ctr: totals[4], activeBrandUsers, activeCtrUsers },
    series: mergeSeries(keys, { users, companies, logins, brand, ctr }),
    monthly: mergeSeries(mKeys, { users: mUsers, logins: mLogins, brand: mBrand, ctr: mCtr }),
    segments: segmentRows.map(s => ({ segment: s._id || 'unknown', count: s.count })),
    weekdayActivity: weekdays.map((d, i) => ({ day: d, count: weekdayRows.find(r => r._id === i + 1)?.count || 0 }))
  });
}));

// ─── Model activity ─────────────────────────────────────────────────────────

async function ctrServiceHealth() {
  const base = (process.env.CTR_MODEL_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const r = await fetch(new URL('/health', `${base}/`).toString(), {
      headers: process.env.CTR_MODEL_API_KEY ? { 'X-API-Key': process.env.CTR_MODEL_API_KEY } : {},
      signal: controller.signal
    });
    const body = await r.json().catch(() => ({}));
    return r.ok ? { status: 'online', model: body.model || 'CatBoost v5' } : { status: 'error', httpStatus: r.status };
  } catch {
    return { status: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

router.get('/models', wrap(async (req, res) => {
  const range = parseRange(req.query.range || '30d');
  const earliest = await earliestDate();
  const keys = bucketKeys(range, earliest);
  const inRange = dateMatch('createdAt', range.start);
  const brandMatch = { analysisType: 'brand_consistency', ...inRange };
  const ctrMatch = { analysisType: 'ctr', ...inRange };

  const perModel = async (type, match) => {
    const [total, inRangeCount, users, companies, first, last] = await Promise.all([
      Analysis.countDocuments({ analysisType: type }),
      Analysis.countDocuments(match),
      Analysis.distinct('userId', match),
      Analysis.distinct('companyName', match),
      Analysis.findOne({ analysisType: type }).sort({ createdAt: 1 }).select('createdAt').lean(),
      Analysis.findOne({ analysisType: type }).sort({ createdAt: -1 }).select('createdAt').lean()
    ]);
    return {
      total, inRange: inRangeCount, activeUsers: users.length, activeCompanies: companies.length,
      firstRunAt: first?.createdAt || null, lastRunAt: last?.createdAt || null
    };
  };

  const [brand, ctr, brandSeries, ctrSeries, mBrand, mCtr] = await Promise.all([
    perModel('brand_consistency', brandMatch),
    perModel('ctr', ctrMatch),
    countByBucket(Analysis, brandMatch, 'createdAt', range.granularity),
    countByBucket(Analysis, ctrMatch, 'createdAt', range.granularity),
    countByBucket(Analysis, { analysisType: 'brand_consistency' }, 'createdAt', 'month'),
    countByBucket(Analysis, { analysisType: 'ctr' }, 'createdAt', 'month')
  ]);

  const [brandStats, brandStatus, ctrPlatforms, ctrGoals, ctrSegments, ctrBudget, ctrVersions, recent, health] = await Promise.all([
    Analysis.aggregate([
      { $match: { ...brandMatch, 'result.overall_score': { $type: 'number' } } },
      { $group: { _id: null, avg: { $avg: '$result.overall_score' }, min: { $min: '$result.overall_score' }, max: { $max: '$result.overall_score' } } }
    ]),
    Analysis.aggregate([{ $match: brandMatch }, { $group: { _id: '$result.status', count: { $sum: 1 } } }]),
    Analysis.aggregate([{ $match: ctrMatch }, { $group: { _id: '$result.best_overall.platform', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Analysis.aggregate([{ $match: ctrMatch }, { $group: { _id: '$input.campaign_goal', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Analysis.aggregate([{ $match: ctrMatch }, { $group: { _id: '$input.customer_segment', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Analysis.aggregate([
      { $match: ctrMatch },
      { $group: { _id: null, avgBudget: { $avg: { $convert: { input: '$input.daily_budget_inr', to: 'double', onError: null, onNull: null } } }, avgCtr: { $avg: '$result.best_overall.expected_ctr_percent' } } }
    ]),
    Analysis.aggregate([{ $match: ctrMatch }, { $group: { _id: { $ifNull: ['$result.model_version', 'unversioned'] }, count: { $sum: 1 } } }]),
    Analysis.find(inRange).sort({ createdAt: -1 }).limit(15).lean(),
    ctrServiceHealth()
  ]);

  const list = (rows, key) => rows.map(r => ({ [key]: r._id ?? 'unknown', count: r.count }));

  res.json({
    success: true,
    range: range.key,
    granularity: range.granularity,
    note: 'Counts are based on Analysis records, which are written only after a model run succeeds. Failed requests and page visits are not stored and are not counted.',
    brand: {
      ...brand,
      name: 'Brand Consistency Analyzer',
      avgScore: brandStats[0] ? Math.round(brandStats[0].avg * 100) / 100 : null,
      minScore: brandStats[0]?.min ?? null,
      maxScore: brandStats[0]?.max ?? null,
      statusBreakdown: list(brandStatus, 'status')
    },
    ctr: {
      ...ctr,
      name: 'CTR Prediction (CatBoost v5)',
      service: health,
      avgBudgetInr: ctrBudget[0]?.avgBudget != null ? Math.round(ctrBudget[0].avgBudget) : null,
      avgBestCtrPercent: ctrBudget[0]?.avgCtr != null ? Math.round(ctrBudget[0].avgCtr * 100) / 100 : null,
      bestPlatforms: list(ctrPlatforms, 'platform'),
      goals: list(ctrGoals, 'goal'),
      segments: list(ctrSegments, 'segment'),
      modelVersions: list(ctrVersions, 'version')
    },
    series: mergeSeries(keys, { brand: brandSeries, ctr: ctrSeries }),
    monthly: mergeSeries(monthKeys(earliest, new Date()), { brand: mBrand, ctr: mCtr }),
    recent: recent.map(summarizeAnalysis)
  });
}));

router.get('/analyses', wrap(async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 100000);
  const limit = toInt(req.query.limit, 20, 1, 100);
  const query = {};
  if (['ctr', 'brand_consistency'].includes(req.query.type)) query.analysisType = req.query.type;
  if (req.query.search) query.companyName = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
  Object.assign(query, dateMatch('createdAt', parseRange(req.query.range).start));
  const [total, rows] = await Promise.all([
    Analysis.countDocuments(query),
    Analysis.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean()
  ]);
  res.json({ success: true, analyses: rows.map(summarizeAnalysis), pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
}));

// ─── Login sessions ─────────────────────────────────────────────────────────

router.get('/sessions', wrap(async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 100000);
  const limit = toInt(req.query.limit, 25, 1, 100);
  const now = new Date();
  const role = req.query.role === 'admin' ? 'admin' : 'user';

  const match = { role };
  if (req.query.search) {
    const re = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
    match.$or = [{ email: re }, { companyName: re }];
  }
  Object.assign(match, dateMatch('loginAt', parseRange(req.query.range).start));

  const pipeline = [
    { $match: match },
    { $addFields: { status: sessionStatusExpr(now) } }
  ];
  if (['active', 'idle', 'ended', 'expired'].includes(req.query.status)) pipeline.push({ $match: { status: req.query.status } });
  pipeline.push({
    $facet: {
      rows: [
        { $sort: { loginAt: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
        { $project: { sessionId: 0, ip: 0, __v: 0 } }
      ],
      total: [{ $count: 'n' }]
    }
  });

  const [[out], statusCounts, since, logins24h, logouts] = await Promise.all([
    LoginSession.aggregate(pipeline),
    LoginSession.aggregate([{ $match: { role } }, { $group: { _id: sessionStatusExpr(now), count: { $sum: 1 } } }]),
    trackingSince(),
    LoginSession.countDocuments({ role, method: 'login', loginAt: { $gte: new Date(now.getTime() - DAY_MS) } }),
    LoginSession.countDocuments({ role, logoutAt: { $ne: null } })
  ]);
  const total = out.total[0]?.n || 0;
  const counts = { active: 0, idle: 0, ended: 0, expired: 0 };
  statusCounts.forEach(s => { counts[s._id] = s.count; });

  res.json({
    success: true,
    role,
    activeWindowMinutes: ACTIVE_WINDOW_MIN,
    loginTrackingSince: since,
    summary: { ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0), logins24h, logouts },
    sessions: out.rows,
    pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}));

// ─── Security monitoring (SIEM-lite) ───────────────────────────────────────

const EVENT_TYPE_LABEL = {
  login_success: 'Successful login',
  login_failed: 'Failed login attempt',
  lockout: 'Account locked (too many failures)'
};

router.get('/security', wrap(async (req, res) => {
  const page = toInt(req.query.page, 1, 1, 100000);
  const limit = toInt(req.query.limit, 25, 1, 100);
  const range = parseRange(req.query.range || '7d');

  const match = {};
  Object.assign(match, dateMatch('createdAt', range.start));
  if (['user', 'admin'].includes(req.query.role)) match.role = req.query.role;
  if (['login_success', 'login_failed', 'lockout'].includes(req.query.type)) match.type = req.query.type;
  if (req.query.flagged === 'true') match.flags = { $exists: true, $not: { $size: 0 } };
  if (req.query.search) {
    const re = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
    match.$or = [{ email: re }, { ip: re }];
  }

  const SecurityEvent = require('../models/SecurityEvent');

  const [rows, total, summary] = await Promise.all([
    SecurityEvent.find(match).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    SecurityEvent.countDocuments(match),
    Promise.all([
      SecurityEvent.countDocuments({ type: 'login_failed', ...dateMatch('createdAt', new Date(Date.now() - DAY_MS)) }),
      SecurityEvent.countDocuments({ type: 'lockout', ...dateMatch('createdAt', new Date(Date.now() - DAY_MS)) }),
      SecurityEvent.countDocuments({ type: 'login_success', flags: { $exists: true, $not: { $size: 0 } }, ...dateMatch('createdAt', new Date(Date.now() - DAY_MS)) }),
      SecurityEvent.countDocuments({ type: 'login_success', ...dateMatch('createdAt', new Date(Date.now() - DAY_MS)) })
    ])
  ]);

  res.json({
    success: true,
    range: range.key,
    summary: {
      failedLogins24h: summary[0],
      lockouts24h: summary[1],
      flaggedLogins24h: summary[2],
      successfulLogins24h: summary[3]
    },
    events: rows.map(e => ({
      _id: e._id,
      type: e.type,
      label: EVENT_TYPE_LABEL[e.type] || e.type,
      role: e.role,
      email: e.email,
      ip: e.ip,
      userAgent: e.userAgent,
      flags: e.flags || [],
      details: e.details || '',
      createdAt: e.createdAt
    })),
    pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}));

module.exports = router;