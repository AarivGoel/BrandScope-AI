const express = require('express');
const Analysis = require('../models/Analysis');
const Company = require('../models/Company');
const { protect } = require('../middleware/auth');
const { requestCTRRecommendation } = require('../services/ctrModelClient');
const router = express.Router();

router.post('/recommend', protect, async (req, res) => {
  try {
    const { customer_segment, campaign_goal, daily_budget_inr } = req.body;

    if (!customer_segment || !campaign_goal || !daily_budget_inr) {
      return res.status(400).json({ success: false, message: 'Please provide customer_segment, campaign_goal, and daily_budget_inr' });
    }

    const company = await Company.findOne({ userId: req.user._id });
    const companyName = company ? company.companyName : req.user.companyName;

    const result = await requestCTRRecommendation({
      customer_segment,
      campaign_goal,
      daily_budget_inr: Number(daily_budget_inr),
      company: companyName
    });

    await Analysis.create({
      userId: req.user._id,
      companyName,
      analysisType: 'ctr',
      input: { customer_segment, campaign_goal, daily_budget_inr },
      result
    });

    res.json({ success: true, ...result });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const fieldMessages = {
        password: 'Password must be at least 6 characters long',
        email: 'Please enter a valid email address',
        companyName: 'Please enter a valid company name',
        customerSegment: 'Please select a valid customer segment'
      };
      const firstField = Object.keys(error.errors)[0];
      return res.status(400).json({
        success: false,
        message: fieldMessages[firstField] || 'Please check your details and try again'
      });
    }
    const isModelUnavailable = error.name === 'AbortError' || error.cause?.code === 'ECONNREFUSED';
    res.status(isModelUnavailable ? 503 : 502).json({
      success: false,
      message: isModelUnavailable
        ? 'CTR model service is unavailable'
        : `CTR model error: ${error.message}`
    });
  }
});

router.get('/options', (req, res) => {
  res.json({
    customer_segments: ['health', 'home', 'technology', 'food', 'fashion', 'education', 'entertainment', 'finance', 'travel', 'ecommerce', 'b2b', 'real_estate'],
    campaign_goals: ['product_launch', 'market_expansion', 'increase_sales', 'brand_awareness'],
    platforms: ['instagram', 'facebook', 'pinterest', 'twitter', 'linkedin', 'google_display']
  });
});

module.exports = router;
