const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  subject: { type: String, required: true },
  faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  classroom: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom' },
  department: { type: String, required: true },
  section: { type: String },
  dueDate: { type: Date, required: true },
  maxMarks: { type: Number, required: true },
  type: { type: String, enum: ['assignment', 'project', 'quiz', 'exam'], default: 'assignment' },
  attachments: [{ name: String, url: String, type: String }],
  allowLate: { type: Boolean, default: false },
  latePenalty: { type: Number, default: 0 },
  plagiarismCheck: { type: Boolean, default: true },
  isPublished: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Assignment', assignmentSchema);
