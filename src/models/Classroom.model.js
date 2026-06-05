const mongoose = require('mongoose');

const SEMESTERS = ['1st','2nd','3rd','4th','5th','6th','7th','8th'];
const SECTIONS  = ['A','B','C','D','E','F','G','H'];

const classroomSchema = new mongoose.Schema({
  subject:    { type: String, required: true },
  semester:   { type: String, enum: SEMESTERS, required: true },
  section:    { type: String, enum: [...SECTIONS, 'ALL'], required: true },
  topic:      { type: String },
  faculty:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  department: { type: String, required: true },
  date:       { type: Date, required: true },
  time:       { type: String, required: true },
  duration:   { type: Number, default: 60 },

  // classType: 'regular' = semester+section specific | 'meeting' = all semesters + all sections + all faculty
  classType:  { type: String, enum: ['regular', 'meeting'], default: 'regular' },
  // for meeting class: targets ALL students and ALL faculty regardless of semester/section
  targetAll:  { type: Boolean, default: false },

  status:     { type: String, enum: ['scheduled','live','ended','cancelled'], default: 'scheduled' },
  roomId:     { type: String, unique: true },

  participants: [{
    user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    joinedAt: { type: Date },
    leftAt:   { type: Date },
    duration: { type: Number, default: 0 },
  }],

  maxParticipants: { type: Number, default: 500 },
  isRecorded:      { type: Boolean, default: false },
  recording:       { type: mongoose.Schema.Types.ObjectId, ref: 'Recording' },
  materials: [{ name: String, url: String, type: String, uploadedAt: { type: Date, default: Date.now } }],
  chat: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, message: String, timestamp: { type: Date, default: Date.now } }],
  engagementScore: { type: Number, default: 0 },
  startedAt:  { type: Date },
  endedAt:    { type: Date },
}, { timestamps: true });

classroomSchema.pre('save', function (next) {
  if (!this.roomId) {
    this.roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  next();
});

// Indexes for fast queries
classroomSchema.index({ faculty: 1, date: -1 });
classroomSchema.index({ semester: 1, section: 1, classType: 1 });
classroomSchema.index({ classType: 1, targetAll: 1 });
classroomSchema.index({ status: 1, date: -1 });
classroomSchema.index({ department: 1, date: -1 });

module.exports = mongoose.model('Classroom', classroomSchema);
module.exports.SEMESTERS = SEMESTERS;
module.exports.SECTIONS  = SECTIONS;
