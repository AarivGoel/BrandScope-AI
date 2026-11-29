const express = require('express');
const Analysis = require('../models/Analysis');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const { type, search, page = 1, limit = 20 } = req.query;
    const query = { userId: req.user._id };

    if (type && type !== 'all') query.analysisType = type;
    if (search) query.companyName = { $regex: search, $options: 'i' };

    const total = await Analysis.countDocuments(query);
    const analyses = await Analysis.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      analyses,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('[history/GET]', error);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.get('/:id', protect, async (req, res) => {
  try {
    const analysis = await Analysis.findOne({ _id: req.params.id, userId: req.user._id });
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found' });
    }
    res.json({ success: true, analysis });
  } catch (error) {
    console.error('[history/GET-by-id]', error);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    const analysis = await Analysis.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'Analysis not found' });
    }
    res.json({ success: true, message: 'Analysis deleted' });
  } catch (error) {
    console.error('[history/DELETE]', error);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
