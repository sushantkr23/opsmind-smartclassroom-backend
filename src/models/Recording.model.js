const mongoose = require('mongoose');

const recordingSchema = new mongoose.Schema({
  classroom: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true },
  faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  url: { type: String, required: true },
  cloudinaryId: { type: String },
  duration: { type: Number, default: 0 },
  size: { type: Number, default: 0 },
  thumbnail: { type: String },
  transcript: { type: String },
  aiNotes: { type: String },
  aiSummary: { type: String },
  views: { type: Number, default: 0 },
  isProcessed: { type: Boolean, default: false },
  processingStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
}, { timestamps: true });

module.exports = mongoose.model('Recording', recordingSchema);
