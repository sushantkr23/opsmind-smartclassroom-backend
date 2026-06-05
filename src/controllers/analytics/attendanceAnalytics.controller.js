const Attendance = require('../../models/Attendance.model');
const Assignment = require('../../models/Assignment.model');
const Submission = require('../../models/Submission.model');
const Classroom = require('../../models/Classroom.model');
const User = require('../../models/User.model');
const Analytics = require('../../models/Analytics.model');
const Department = require('../../models/Department.model');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

const getPeriodFilter = (period) => {
  const now = new Date();
  const map = {
    daily: new Date(now.setDate(now.getDate() - 1)),
    weekly: new Date(now.setDate(now.getDate() - 7)),
    monthly: new Date(now.setMonth(now.getMonth() - 1)),
    semester: new Date(now.setMonth(now.getMonth() - 6)),
    yearly: new Date(now.setFullYear(now.getFullYear() - 1)),
  };
  return map[period] || map.monthly;
};

// GET /analytics/student/:studentId
const getStudentAnalytics = async (req, res, next) => {
  try {
    const studentId = req.params.studentId === 'me' ? req.user._id : req.params.studentId;
    const since = getPeriodFilter(req.query.period || 'semester');

    const [attendanceRecords, submissions, classes] = await Promise.all([
      Attendance.find({ student: studentId, date: { $gte: since } }).populate('classroom', 'subject'),
      Submission.find({ student: studentId, createdAt: { $gte: since } }).populate('assignment', 'maxMarks subject'),
      Classroom.find({ 'participants.user': studentId, status: 'ended', date: { $gte: since } }),
    ]);

    // Attendance breakdown
    const totalClasses = attendanceRecords.length;
    const attended = attendanceRecords.filter(a => a.status === 'present').length;
    const attendancePercent = totalClasses ? Math.round((attended / totalClasses) * 100) : 0;

    // Subject-wise attendance
    const subjectMap = {};
    attendanceRecords.forEach(a => {
      const subj = a.classroom?.subject || 'Other';
      if (!subjectMap[subj]) subjectMap[subj] = { present: 0, total: 0 };
      subjectMap[subj].total++;
      if (a.status === 'present') subjectMap[subj].present++;
    });
    const subjectWise = Object.entries(subjectMap).map(([subject, s]) => ({
      subject, attendance: s.total ? Math.round((s.present / s.total) * 100) : 0,
      present: s.present, total: s.total,
    }));

    // Assignment performance
    const gradedSubmissions = submissions.filter(s => s.status === 'graded');
    const avgScore = gradedSubmissions.length
      ? Math.round(gradedSubmissions.reduce((sum, s) => sum + (s.marks / (s.assignment?.maxMarks || 100)) * 100, 0) / gradedSubmissions.length)
      : 0;

    // Engagement
    const avgEngagement = classes.length
      ? Math.round(classes.reduce((sum, c) => {
          const p = c.participants.find(p => p.user?.toString() === studentId.toString());
          return sum + (p?.duration || 0);
        }, 0) / classes.length)
      : 0;

    const analytics = {
      attendance: { percentage: attendancePercent, attended, total: totalClasses },
      performance: { averageScore: avgScore, gradedAssignments: gradedSubmissions.length, totalSubmissions: submissions.length },
      engagement: { avgSessionMinutes: avgEngagement },
      subjectWise,
      period: req.query.period || 'semester',
    };

    sendSuccess(res, { analytics }, 'Student analytics fetched');
  } catch (err) { next(err); }
};

// GET /analytics/faculty/:facultyId
const getFacultyAnalytics = async (req, res, next) => {
  try {
    const facultyId = req.params.facultyId === 'me' ? req.user._id : req.params.facultyId;
    const since = getPeriodFilter(req.query.period || 'semester');

    const [classes, assignments] = await Promise.all([
      Classroom.find({ faculty: facultyId, date: { $gte: since } })
        .select('status participants engagementScore')
        .lean(),
      Assignment.countDocuments({ faculty: facultyId, createdAt: { $gte: since } }),
    ]);

    const totalClasses  = classes.length;
    const liveClasses   = classes.filter(c => c.status === 'live').length;
    const endedClasses  = classes.filter(c => c.status === 'ended').length;
    const totalStudents = new Set(classes.flatMap(c => c.participants.map(p => p.user?.toString()))).size;
    const endedList     = classes.filter(c => c.status === 'ended');
    const avgAttendance = endedList.length
      ? Math.round(endedList.reduce((sum, c) => sum + c.participants.length, 0) / endedList.length)
      : 0;
    const engagedList   = classes.filter(c => c.engagementScore > 0);
    const avgEngagement = engagedList.length
      ? Math.round(engagedList.reduce((sum, c) => sum + c.engagementScore, 0) / engagedList.length)
      : 0;

    sendSuccess(res, {
      analytics: {
        totalClasses, liveClasses, endedClasses, totalStudents,
        avgAttendance, avgEngagement,
        totalAssignments: assignments,
        period: req.query.period || 'semester',
      }
    }, 'Faculty analytics fetched');
  } catch (err) { next(err); }
};

// GET /analytics/university
const getUniversityAnalytics = async (req, res, next) => {
  try {
    const since = getPeriodFilter(req.query.period || 'semester');
    const [totalStudents, totalFaculty, totalClasses, totalAssignments, recentAttendance] = await Promise.all([
      User.countDocuments({ role: 'student', status: 'active' }),
      User.countDocuments({ role: 'faculty', status: 'active' }),
      Classroom.countDocuments({ date: { $gte: since } }),
      Assignment.countDocuments({ createdAt: { $gte: since } }),
      Attendance.find({ date: { $gte: since } }),
    ]);

    const presentCount = recentAttendance.filter(a => a.status === 'present').length;
    const avgAttendance = recentAttendance.length ? Math.round((presentCount / recentAttendance.length) * 100) : 0;

    sendSuccess(res, {
      analytics: { totalStudents, totalFaculty, totalClasses, totalAssignments, avgAttendance, period: req.query.period || 'semester' }
    }, 'University analytics fetched');
  } catch (err) { next(err); }
};

// GET /analytics/department/:deptId
const getDepartmentAnalytics = async (req, res, next) => {
  try {
    const { deptId } = req.params;
    const since = getPeriodFilter(req.query.period || 'semester');

    const [students, faculty, classes] = await Promise.all([
      User.countDocuments({ role: 'student', department: deptId, status: 'active' }),
      User.countDocuments({ role: 'faculty', department: deptId, status: 'active' }),
      Classroom.find({ department: deptId, date: { $gte: since } }),
    ]);

    const attendance = await Attendance.find({ date: { $gte: since } })
      .populate({ path: 'classroom', match: { department: deptId } });
    const deptAttendance = attendance.filter(a => a.classroom);
    const avgAttendance = deptAttendance.length
      ? Math.round((deptAttendance.filter(a => a.status === 'present').length / deptAttendance.length) * 100)
      : 0;

    sendSuccess(res, {
      analytics: { students, faculty, totalClasses: classes.length, avgAttendance, department: deptId }
    }, 'Department analytics fetched');
  } catch (err) { next(err); }
};

// GET /analytics/attendance
const getAttendanceReport = async (req, res, next) => {
  try {
    const { studentId, classroomId, subject, from, to } = req.query;
    const filter = {};
    if (studentId) filter.student = studentId;
    if (classroomId) filter.classroom = classroomId;
    if (subject) filter.subject = subject;
    if (from || to) filter.date = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };

    if (req.user.role === 'student') filter.student = req.user._id;

    const records = await Attendance.find(filter)
      .populate('student', 'name email')
      .populate('classroom', 'subject section')
      .sort({ date: -1 })
      .limit(500);

    const total = records.length;
    const present = records.filter(r => r.status === 'present').length;
    sendSuccess(res, { records, summary: { total, present, absent: total - present, percentage: total ? Math.round((present / total) * 100) : 0 } }, 'Attendance report fetched');
  } catch (err) { next(err); }
};

// GET /analytics/engagement/:classId
const getEngagementReport = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.classId)
      .populate('participants.user', 'name email');
    if (!classroom) return next(new AppError('Classroom not found', 404));

    const participantStats = classroom.participants.map(p => ({
      user: p.user, joinedAt: p.joinedAt, leftAt: p.leftAt, duration: p.duration,
    }));
    const avgDuration = participantStats.length
      ? Math.round(participantStats.reduce((sum, p) => sum + p.duration, 0) / participantStats.length)
      : 0;

    sendSuccess(res, { engagement: { participants: participantStats, avgDuration, totalCount: participantStats.length, engagementScore: classroom.engagementScore } }, 'Engagement report fetched');
  } catch (err) { next(err); }
};

// GET /analytics/performance
const getPerformanceReport = async (req, res, next) => {
  try {
    const { studentId, subject, from, to } = req.query;
    const filter = { status: 'graded' };
    if (studentId) filter.student = studentId;
    if (req.user.role === 'student') filter.student = req.user._id;

    const submissions = await Submission.find(filter)
      .populate('assignment', 'title subject maxMarks')
      .sort({ createdAt: -1 });

    const bySubject = {};
    submissions.forEach(s => {
      const subj = s.assignment?.subject || 'Other';
      if (!bySubject[subj]) bySubject[subj] = { scores: [], maxMarks: [] };
      bySubject[subj].scores.push(s.marks || 0);
      bySubject[subj].maxMarks.push(s.assignment?.maxMarks || 100);
    });

    const performance = Object.entries(bySubject).map(([subject, d]) => ({
      subject,
      avgScore: Math.round(d.scores.reduce((a, b) => a + b, 0) / d.scores.length),
      avgPercent: Math.round((d.scores.reduce((a, b) => a + b, 0) / d.maxMarks.reduce((a, b) => a + b, 0)) * 100),
      assignments: d.scores.length,
    }));

    sendSuccess(res, { performance, totalGraded: submissions.length }, 'Performance report fetched');
  } catch (err) { next(err); }
};

// GET /analytics/export/:type
const exportReport = async (req, res, next) => {
  try {
    const { type } = req.params;
    const data = { type, generatedAt: new Date(), user: req.user.name, message: `${type} report export - implement CSV/PDF generation here` };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=${type}-report-${Date.now()}.json`);
    res.json(data);
  } catch (err) { next(err); }
};

module.exports = { getStudentAnalytics, getFacultyAnalytics, getUniversityAnalytics, getDepartmentAnalytics, getAttendanceReport, getEngagementReport, getPerformanceReport, exportReport };
