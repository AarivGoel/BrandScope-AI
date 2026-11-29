const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Analysis = require('../models/Analysis');
const Company = require('../models/Company');
const { analyzeBrandConsistency } = require('../services/brandAnalyzer');
const { protect } = require('../middleware/auth');
const router = express.Router();

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Accept both reference images AND the poster file
const uploadFields = upload.fields([
  { name: 'references', maxCount: 50 },
  { name: 'poster', maxCount: 1 }
]);

router.post(
  '/analyze',
  protect,
  (req, res, next) => {
    uploadFields(req, res, (err) => {
      if (err) {
        console.error('[BrandRoute] Upload error:', err.message);
 return res.status(400).json({
          success: false,
          message: 'File upload failed. Please check the file type and size (max 10MB).'
        });
      }
      next();
    });
  },
  async (req, res) => {
  try {
    console.log('[BrandRoute] INPUT RECEIVED');

    const { companyName: inputName, websiteUrl, instagramUrl, linkedinUrl, facebookUrl } = req.body;

    const company = await Company.findOne({ userId: req.user._id });
    const companyName = inputName || (company ? company.companyName : req.user.companyName);

    const referenceFiles = req.files?.references || [];
    const posterFiles = req.files?.poster || [];

    if (referenceFiles.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one reference image is required' });
    }
    if (posterFiles.length === 0) {
      return res.status(400).json({ success: false, message: 'A poster image is required' });
    }

    // Read file buffers for ML processing
    const referenceBuffers = await Promise.all(
      referenceFiles.map(f => fs.promises.readFile(f.path))
    );
    const posterBuffer = await fs.promises.readFile(posterFiles[0].path);

    console.log(`[BrandRoute] Processing ${referenceFiles.length} reference images + 1 poster`);

    // Call the ML model (now async)
    const result = await analyzeBrandConsistency(companyName, referenceBuffers, posterBuffer);
    console.log('[BrandRoute] MODEL EXECUTED');

    // Store analysis in MongoDB with file paths for retrieval
    const analysis = await Analysis.create({
      userId: req.user._id,
      companyName,
      analysisType: 'brand_consistency',
      input: {
        websiteUrl,
        instagramUrl,
        linkedinUrl,
        facebookUrl,
        referenceCount: referenceFiles.length,
        posterPath: posterFiles[0].filename,
        posterName: req.body.posterName || posterFiles[0].originalname,
        referencePaths: referenceFiles.map(f => f.filename)
      },
      result
    });

    console.log(`[BrandRoute] OUTPUT GENERATED — analysis stored: ${analysis._id}`);

    res.json({ success: true, ...result, analysisId: analysis._id });
  } catch (error) {
    console.error('[BrandRoute] Error:', error.message);
    res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
