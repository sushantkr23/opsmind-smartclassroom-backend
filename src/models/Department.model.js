const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true },
  head: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  description: { type: String },
  totalStudents: { type: Number, default: 0 },
  totalFaculty: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Department', departmentSchema);
