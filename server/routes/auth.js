const express = require('express');
const User = require('../models/User');
const Company = require('../models/Company');
const { detectSegment } = require('../services/segmentDetector');
const { protect } = require('../middleware/auth');
const { issueToken, endSession } = require('../services/sessionTracker');
const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { companyName, email, password, customerSegment } = req.body;

    if (!companyName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const detectedSegment = customerSegment || detectSegment(companyName, '');

    const user = await User.create({
      companyName,
      email,
      password,
      customerSegment: detectedSegment
    });

    await Company.create({
      userId: user._id,
      companyName,
      industry: detectedSegment,
      detectedSegment
    });

    const token = await issueToken(user, req, 'register');

    res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        companyName: user.companyName,
        email: user.email,
        customerSegment: user.customerSegment
      }
    });
  } catch (error) {
    console.error('[auth/register]', error);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // The shared admin account signs in through the separate admin portal only.
    if (user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admin accounts must sign in at /admin/login' });
    }

    const token = await issueToken(user, req, 'login');

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        companyName: user.companyName,
        email: user.email,
        customerSegment: user.customerSegment
      }
    });
  } catch (error) {
    console.error('[auth/login]', error);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.get('/me', protect, async (req, res) => {
  const company = await Company.findOne({ userId: req.user._id });
  res.json({
    success: true,
    user: {
      _id: req.user._id,
      companyName: req.user.companyName,
      email: req.user.email,
      customerSegment: req.user.customerSegment
    },
    company
  });
});

// Records a logout event for the current session (if the token carries a session id).
router.post('/logout', protect, async (req, res) => {
  try {
    await endSession(req.sessionId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Logout could not be recorded' });
  }
});

module.exports = router;