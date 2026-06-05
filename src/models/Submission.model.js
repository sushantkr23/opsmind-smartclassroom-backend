const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileUrl: { type: String },
  cloudinaryId: { type: String },
  content: { type: String },
  status: { type: String, enum: ['submitted', 'graded', 'late', 'pending'], default: 'submitted' },
  marks: { type: Number },
  feedback: { type: String },
  plagiarismScore: { type: Number, default: 0 },
  plagiarismRisk: { type: String, enum: ['low', 'medium', 'high', 'unknown'], default: 'unknown' },
  submittedAt: { type: Date, default: Date.now },
  gradedAt: { type: Date },
  gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Submission', submissionSchema);
