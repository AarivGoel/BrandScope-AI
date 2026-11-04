const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Company = require('../models/Company');
const { detectSegment } = require('../services/segmentDetector');
const { protect } = require('../middleware/auth');
const router = express.Router();

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'brandscope_ai_secret_key_change_in_production_2026', {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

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

    res.status(201).json({
      success: true,
      token: generateToken(user._id),
      user: {
        _id: user._id,
        companyName: user.companyName,
        email: user.email,
        customerSegment: user.customerSegment
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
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

    res.json({
      success: true,
      token: generateToken(user._id),
      user: {
        _id: user._id,
        companyName: user.companyName,
        email: user.email,
        customerSegment: user.customerSegment
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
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

module.exports = router;
