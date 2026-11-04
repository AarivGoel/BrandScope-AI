const mongoose = require('mongoose');

const analysisSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  companyName: {
    type: String,
    required: true,
    trim: true
  },
  analysisType: {
    type: String,
    enum: ['ctr', 'brand_consistency'],
    required: true
  },
  input: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  result: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

analysisSchema.index({ userId: 1, createdAt: -1 });
analysisSchema.index({ analysisType: 1 });

module.exports = mongoose.model('Analysis', analysisSchema);
