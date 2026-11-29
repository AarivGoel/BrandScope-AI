const express = require('express');
const Analysis = require('../models/Analysis');
const Company = require('../models/Company');
const User = require('../models/User');
const { generateInsights } = require('../services/insightsGenerator');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const company = await Company.findOne({ userId: req.user._id });
    const recentAnalyses = await Analysis.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(10);

    const insights = generateInsights(
      company ? company.companyName : user.companyName,
      user.customerSegment || (company ? company.detectedSegment : 'General'),
      recentAnalyses
    );

    res.json({ success: true, ...insights });
  } catch (error) {
    console.error('[insights/GET]', error);
res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
