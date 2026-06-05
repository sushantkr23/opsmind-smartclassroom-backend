const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  classroom: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { type: String, required: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ['present', 'absent', 'late'], default: 'absent' },
  markedBy: { type: String, enum: ['manual', 'ai', 'self'], default: 'manual' },
  joinTime: { type: Date },
  leaveTime: { type: Date },
  duration: { type: Number, default: 0 }, // minutes
  attentionScore: { type: Number, default: 0 },
  remarks: { type: String },
}, { timestamps: true });

attendanceSchema.index({ classroom: 1, student: 1, date: 1 }, { unique: true });
attendanceSchema.index({ student: 1, date: -1 });
attendanceSchema.index({ faculty: 1, date: -1 });
attendanceSchema.index({ date: -1, status: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
