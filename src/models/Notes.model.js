const mongoose = require('mongoose');

const notesSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  subject: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['manual', 'ai', 'lecture'], default: 'manual' },
  classroom: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom' },
  recording: { type: mongoose.Schema.Types.ObjectId, ref: 'Recording' },
  tags: [{ type: String }],
  isPublic: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Notes', notesSchema);
