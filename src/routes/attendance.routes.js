const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const Attendance = require('../models/Attendance.model');
const Student = require('../models/Student.model');
const { sendSuccess } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');

// GET /attendance/my - student's own attendance
router.get('/my', protect, async (req, res, next) => {
  try {
    const { subject, from, to } = req.query;
    const filter = { student: req.user._id };
    if (subject) filter.subject = subject;
    if (from || to) filter.date = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };

    const records = await Attendance.find(filter)
      .populate('classroom', 'subject section date topic')
      .sort({ date: -1 });

    const total = records.length;
    const present = records.filter(r => r.status === 'present').length;
    sendSuccess(res, {
      records,
      summary: { total, present, absent: total - present, percentage: total ? Math.round((present / total) * 100) : 0 }
    }, 'Attendance fetched');
  } catch (err) { next(err); }
});

// GET /attendance/classroom/:classId
router.get('/classroom/:classId', protect, authorize('faculty', 'admin'), async (req, res, next) => {
  try {
    const records = await Attendance.find({ classroom: req.params.classId })
      .populate('student', 'name email avatar')
      .sort({ createdAt: -1 });
    sendSuccess(res, { records }, 'Attendance fetched');
  } catch (err) { next(err); }
});

// GET /attendance/student/:studentId/stats
router.get('/student/:studentId/stats', protect, async (req, res, next) => {
  try {
    const studentId = req.params.studentId === 'me' ? req.user._id : req.params.studentId;
    const records = await Attendance.find({ student: studentId });
    const total = records.length;
    const present = records.filter(r => r.status === 'present').length;
    const late = records.filter(r => r.status === 'late').length;

    const bySubject = {};
    records.forEach(r => {
      if (!bySubject[r.subject]) bySubject[r.subject] = { present: 0, total: 0 };
      bySubject[r.subject].total++;
      if (r.status === 'present' || r.status === 'late') bySubject[r.subject].present++;
    });

    sendSuccess(res, {
      stats: {
        total, present, late, absent: total - present - late,
        percentage: total ? Math.round((present / total) * 100) : 0,
        bySubject: Object.entries(bySubject).map(([subject, s]) => ({
          subject, ...s, percentage: Math.round((s.present / s.total) * 100)
        })),
      }
    }, 'Attendance stats fetched');
  } catch (err) { next(err); }
});

// POST /attendance/bulk
router.post('/bulk', protect, authorize('faculty', 'admin'), async (req, res, next) => {
  try {
    const { classroomId, date, subject, records } = req.body;
    const ops = records.map(r => ({
      updateOne: {
        filter: { classroom: classroomId, student: r.studentId, date: new Date(date) },
        update: { $set: { status: r.status, subject, faculty: req.user._id, markedBy: 'manual' } },
        upsert: true,
      }
    }));
    await Attendance.bulkWrite(ops);
    sendSuccess(res, { count: records.length }, 'Bulk attendance saved');
  } catch (err) { next(err); }
});

module.exports = router;
