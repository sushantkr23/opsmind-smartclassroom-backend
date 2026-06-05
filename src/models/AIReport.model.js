const mongoose = require('mongoose');

const aiReportSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['performance', 'attendance', 'engagement', 'recommendation'], required: true },
  data: { type: mongoose.Schema.Types.Mixed },
  insights: [{ type: String }],
  recommendations: [{ type: String }],
  generatedAt: { type: Date, default: Date.now },
  period: { start: Date, end: Date },
}, { timestamps: true });

module.exports = mongoose.model('AIReport', aiReportSchema);
