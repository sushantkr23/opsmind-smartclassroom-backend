const mongoose = require('mongoose');

const SEMESTERS = ['1st','2nd','3rd','4th','5th','6th','7th','8th'];
const SECTIONS  = ['A','B','C','D','E','F','G','H'];

const studentSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  rollNo:   { type: String, required: true, unique: true },
  semester: { type: String, enum: SEMESTERS, required: true },
  section:  { type: String, enum: SECTIONS, required: true },
  batch:    { type: String },
  cgpa:     { type: Number, default: 0, min: 0, max: 10 },
  enrolledCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Classroom' }],
  attendanceStats: {
    totalClasses:    { type: Number, default: 0 },
    attendedClasses: { type: Number, default: 0 },
    percentage:      { type: Number, default: 0 },
  },
  academicYear: { type: String },
  admissionDate: { type: Date, default: Date.now },
}, { timestamps: true });

studentSchema.virtual('attendancePercentage').get(function () {
  if (this.attendanceStats.totalClasses === 0) return 0;
  return Math.round((this.attendanceStats.attendedClasses / this.attendanceStats.totalClasses) * 100);
});

// Indexes — only add compound index, unique: true on fields already creates individual indexes
studentSchema.index({ semester: 1, section: 1 });

module.exports = mongoose.model('Student', studentSchema);
module.exports.SEMESTERS = SEMESTERS;
module.exports.SECTIONS  = SECTIONS;
