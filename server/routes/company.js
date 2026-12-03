const express = require('express');
const Company = require('../models/Company');
const { detectSegment } = require('../services/segmentDetector');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const company = await Company.findOne({ userId: req.user._id });
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company profile not found' });
    }
    res.json({ success: true, company });
  } catch (error) {
    console.error('[company/GET]', error);
    res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.put('/', protect, async (req, res) => {
  try {
    const { companyName, industry, website, instagram, linkedin, facebook, twitter } = req.body;
    const update = {};

    if (companyName) update.companyName = companyName;
    if (industry) update.industry = industry;
    if (website) {
      update.website = website;
      update.detectedSegment = detectSegment(companyName || req.user.companyName, website);
    }
    if (instagram !== undefined) update['socialLinks.instagram'] = instagram;
    if (linkedin !== undefined) update['socialLinks.linkedin'] = linkedin;
    if (facebook !== undefined) update['socialLinks.facebook'] = facebook;
    if (twitter !== undefined) update['socialLinks.twitter'] = twitter;

    const company = await Company.findOneAndUpdate(
      { userId: req.user._id },
      { $set: update },
      { new: true, runValidators: true }
    );

    res.json({ success: true, company });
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
    console.error('[company/PUT]', error);
    res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.post('/detect-segment', protect, async (req, res) => {
  try {
    const { companyName, website } = req.body;
    const segment = detectSegment(companyName || req.user.companyName, website || '');
    res.json({ success: true, detectedSegment: segment });
  } catch (error) {
    console.error('[company/detect-segment]', error);
    res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
