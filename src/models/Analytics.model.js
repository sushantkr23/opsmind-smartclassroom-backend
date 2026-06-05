const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['student', 'faculty', 'department', 'university'], required: true },
  period: { type: String, enum: ['daily', 'weekly', 'monthly', 'semester', 'yearly'], default: 'monthly' },
  date: { type: Date, default: Date.now },
  metrics: {
    attendance: { type: Number, default: 0 },
    performance: { type: Number, default: 0 },
    engagement: { type: Number, default: 0 },
    assignments: { submitted: Number, pending: Number, graded: Number },
    classes: { attended: Number, total: Number },
  },
  subjectWise: [{ subject: String, attendance: Number, marks: Number, grade: String }],
}, { timestamps: true });

module.exports = mongoose.model('Analytics', analyticsSchema);
