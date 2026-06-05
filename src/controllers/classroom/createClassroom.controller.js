const Classroom = require('../../models/Classroom.model');
const Attendance = require('../../models/Attendance.model');
const Student    = require('../../models/Student.model');
const Faculty    = require('../../models/Faculty.model');
const { sendSuccess, sendPaginated } = require('../../utils/responseHandler');
const AppError   = require('../../utils/errorHandler');
const { createNotification } = require('../../services/notifications/realtimeNotification.service');
const { uploadToCloudinary }  = require('../../services/cloud/cloudinary.service');
const { getIO }  = require('../../config/socket');
const { analyticsQueue } = require('../../config/bullmq');

// ── GET /classroom/classes ────────────────────────────────────────────────────
const getClasses = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status, subject } = req.query;
    let filter = {};

    if (req.user.role === 'faculty') {
      // Faculty sees their own classes + all meeting classes
      filter = { $or: [{ faculty: req.user._id }, { classType: 'meeting' }] };

    } else if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (!student) return next(new AppError('Student profile not found', 404));

      // Student sees: classes matching their semester+section OR meeting/all classes
      filter = {
        $or: [
          { semester: student.semester, section: student.section, classType: 'regular' },
          { classType: 'meeting', targetAll: true },
        ]
      };

    } else if (req.user.role === 'admin') {
      filter = {}; // admin sees all
    }

    // Merge status/subject into $or filter safely
    const finalFilter = (filter.$or)
      ? { $and: [filter, ...(status ? [{ status }] : []), ...(subject ? [{ subject: new RegExp(subject, 'i') }] : [])] }
      : { ...filter, ...(status && { status }), ...(subject && { subject: new RegExp(subject, 'i') }) };

    const total   = await Classroom.countDocuments(finalFilter);
    const classes = await Classroom.find(finalFilter)
      .populate('faculty', 'name email avatar')
      .populate('recording', 'url thumbnail duration')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    sendPaginated(res, classes, total, page, limit, 'Classes fetched');
  } catch (err) { next(err); }
};

// ── GET /classroom/classes/:id ────────────────────────────────────────────────
const getClassById = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id)
      .populate('faculty', 'name email avatar designation')
      .populate('participants.user', 'name email avatar role')
      .populate('recording');
    if (!classroom) return next(new AppError('Classroom not found', 404));
    sendSuccess(res, { classroom }, 'Classroom fetched');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes ───────────────────────────────────────────────────
const createClassroom = async (req, res, next) => {
  try {
    const { subject, semester, section, topic, date, time, duration, maxParticipants, classType } = req.body;

    // Meeting class: only admin can create, targets ALL
    if (classType === 'meeting' && req.user.role !== 'admin') {
      return next(new AppError('Only admin can schedule meeting/review classes', 403));
    }

    const classroom = await Classroom.create({
      subject, semester, section, topic, date, time,
      duration: duration || 60,
      maxParticipants: maxParticipants || 500,
      classType: classType || 'regular',
      targetAll: classType === 'meeting',
      faculty: req.user._id,
      department: req.user.department,
    });

    await Faculty.findOneAndUpdate({ user: req.user._id }, { $inc: { classesCount: 1 } });
    sendSuccess(res, { classroom }, 'Classroom scheduled', 201);
  } catch (err) { next(err); }
};

// ── PUT /classroom/classes/:id ────────────────────────────────────────────────
const updateClassroom = async (req, res, next) => {
  try {
    const classroom = await Classroom.findOne({ _id: req.params.id, faculty: req.user._id });
    if (!classroom) return next(new AppError('Classroom not found or not authorized', 404));
    if (classroom.status === 'live') return next(new AppError('Cannot edit a live classroom', 400));
    Object.assign(classroom, req.body);
    await classroom.save();
    sendSuccess(res, { classroom }, 'Classroom updated');
  } catch (err) { next(err); }
};

// ── DELETE /classroom/classes/:id ─────────────────────────────────────────────
const deleteClassroom = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, faculty: req.user._id };
    const classroom = await Classroom.findOneAndDelete(query);
    if (!classroom) return next(new AppError('Classroom not found', 404));
    sendSuccess(res, {}, 'Classroom deleted');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/start ─────────────────────────────────────────
const startClassroom = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, faculty: req.user._id };
    const classroom = await Classroom.findOne(query);
    if (!classroom) return next(new AppError('Classroom not found', 404));
    if (classroom.status === 'live') return next(new AppError('Class already live', 400));

    classroom.status    = 'live';
    classroom.startedAt = new Date();
    await classroom.save();

    try {
      const io = getIO();
      io.to(`class:${classroom.roomId}`).emit('class:started', { classId: classroom._id, roomId: classroom.roomId });
      // Also broadcast to semester+section room or global room for meetings
      if (classroom.classType === 'meeting') {
        io.emit('class:live-notification', { classroom: { _id: classroom._id, subject: classroom.subject, roomId: classroom.roomId, classType: 'meeting' } });
      } else {
        io.to(`sem:${classroom.semester}:sec:${classroom.section}`).emit('class:live-notification', {
          classroom: { _id: classroom._id, subject: classroom.subject, semester: classroom.semester, section: classroom.section, roomId: classroom.roomId }
        });
      }
    } catch (_) {}

    sendSuccess(res, { classroom }, 'Class started');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/end ───────────────────────────────────────────
const endClassroom = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, faculty: req.user._id };
    const classroom = await Classroom.findOne(query);
    if (!classroom) return next(new AppError('Classroom not found', 404));

    classroom.status   = 'ended';
    classroom.endedAt  = new Date();
    classroom.duration = classroom.startedAt
      ? Math.round((new Date() - classroom.startedAt) / 60000)
      : classroom.duration;
    await classroom.save();

    // Auto-mark attendance for students present > 10 mins
    const presentUsers = classroom.participants.filter(p => p.duration > 10);
    for (const p of presentUsers) {
      await Attendance.findOneAndUpdate(
        { classroom: classroom._id, student: p.user, date: classroom.date },
        { status: 'present', markedBy: 'ai', faculty: classroom.faculty, subject: classroom.subject, joinTime: p.joinedAt, leaveTime: p.leftAt || new Date(), duration: p.duration },
        { upsert: true, new: true }
      );
    }

    try {
      const io = getIO();
      io.to(`class:${classroom.roomId}`).emit('class:ended', { classId: classroom._id });
    } catch (_) {}

    if (classroom.recording && analyticsQueue) {
      try { await analyticsQueue.add('generate-class-analytics', { classroomId: classroom._id }, { delay: 5000 }); } catch (_) {}
    }

    sendSuccess(res, { classroom }, 'Class ended');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/join ──────────────────────────────────────────
const joinClassroom = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) return next(new AppError('Classroom not found', 404));
    if (classroom.status !== 'live') return next(new AppError('Class is not live', 400));

    // ── STRICT ACCESS CONTROL ──────────────────────────────────────────────
    if (req.user.role === 'student') {
      const student = await Student.findOne({ user: req.user._id });
      if (!student) return next(new AppError('Student profile not found', 404));

      if (classroom.classType === 'regular') {
        // Must match BOTH semester AND section
        if (student.semester !== classroom.semester) {
          return next(new AppError(`This class is for Semester ${classroom.semester} students only`, 403));
        }
        if (student.section !== classroom.section) {
          return next(new AppError(`This class is for Section ${classroom.section} students only`, 403));
        }
      }
      // meeting class (targetAll=true): all students allowed — no restriction
    }

    // Faculty: only the assigned faculty or admin can join as host
    // Other faculty can observe meeting classes only
    if (req.user.role === 'faculty') {
      if (classroom.classType === 'regular' && classroom.faculty.toString() !== req.user._id.toString()) {
        return next(new AppError('You are not the assigned faculty for this class', 403));
      }
    }

    const alreadyIn = classroom.participants.find(p => p.user?.toString() === req.user._id.toString());
    if (!alreadyIn) {
      classroom.participants.push({ user: req.user._id, joinedAt: new Date() });
      await classroom.save();
    }

    sendSuccess(res, { roomId: classroom.roomId, classId: classroom._id, classType: classroom.classType }, 'Joined classroom');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/leave ─────────────────────────────────────────
const leaveClassroom = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) return next(new AppError('Classroom not found', 404));

    const participant = classroom.participants.find(p => p.user?.toString() === req.user._id.toString());
    if (participant) {
      participant.leftAt  = new Date();
      participant.duration = Math.round((new Date() - participant.joinedAt) / 60000);
      await classroom.save();
    }
    sendSuccess(res, {}, 'Left classroom');
  } catch (err) { next(err); }
};

// ── GET /classroom/classes/:id/attendance ─────────────────────────────────────
const getAttendance = async (req, res, next) => {
  try {
    const records = await Attendance.find({ classroom: req.params.id })
      .populate('student', 'name email avatar')
      .sort({ createdAt: -1 });
    sendSuccess(res, { attendance: records }, 'Attendance fetched');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/attendance ────────────────────────────────────
const markAttendance = async (req, res, next) => {
  try {
    const { studentId, status, remarks } = req.body;
    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) return next(new AppError('Classroom not found', 404));

    const record = await Attendance.findOneAndUpdate(
      { classroom: req.params.id, student: studentId, date: classroom.date },
      { status, remarks, markedBy: 'manual', faculty: req.user._id, subject: classroom.subject },
      { upsert: true, new: true }
    );
    sendSuccess(res, { record }, 'Attendance marked');
  } catch (err) { next(err); }
};

// ── POST /classroom/classes/:id/materials ─────────────────────────────────────
const uploadMaterial = async (req, res, next) => {
  try {
    if (!req.file) return next(new AppError('No file uploaded', 400));
    const classroom = await Classroom.findOne({ _id: req.params.id, faculty: req.user._id });
    if (!classroom) return next(new AppError('Classroom not found', 404));

    const result = await uploadToCloudinary(req.file.path, 'materials');
    classroom.materials.push({ name: req.body.name || req.file.originalname, url: result.url, type: result.format });
    await classroom.save();
    sendSuccess(res, { material: classroom.materials.slice(-1)[0] }, 'Material uploaded');
  } catch (err) { next(err); }
};

// ── GET /classroom/classes/:id/materials ──────────────────────────────────────
const getMaterials = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id).select('materials');
    if (!classroom) return next(new AppError('Classroom not found', 404));
    sendSuccess(res, { materials: classroom.materials }, 'Materials fetched');
  } catch (err) { next(err); }
};

// ── GET /classroom/classes/:id/participants ────────────────────────────────────
const getLiveParticipants = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.id)
      .populate('participants.user', 'name email avatar role');
    if (!classroom) return next(new AppError('Classroom not found', 404));
    const live = classroom.participants.filter(p => !p.leftAt);
    sendSuccess(res, { participants: live, count: live.length }, 'Live participants fetched');
  } catch (err) { next(err); }
};

// ── GET /classroom/meta ── return semester/section constants ──────────────────
const getMeta = (req, res) => {
  res.json({
    success: true,
    data: {
      semesters: ['1st','2nd','3rd','4th','5th','6th','7th','8th'],
      sections:  ['A','B','C','D','E','F','G','H'],
    }
  });
};

module.exports = {
  getClasses, getClassById, createClassroom, updateClassroom, deleteClassroom,
  startClassroom, endClassroom, joinClassroom, leaveClassroom,
  getAttendance, markAttendance, uploadMaterial, getMaterials, getLiveParticipants, getMeta,
};
