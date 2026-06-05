const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const User = require('../models/User.model');
const Student = require('../models/Student.model');
const Faculty = require('../models/Faculty.model');
const Department = require('../models/Department.model');
const Classroom = require('../models/Classroom.model');
const Assignment = require('../models/Assignment.model');
const { sendSuccess, sendPaginated } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');

router.use(protect, authorize('admin'));

// GET /admin/users
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, status, department, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (department) filter.department = department;
    if (search) filter.$or = [{ name: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }];

    const total = await User.countDocuments(filter);
    const users = await User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit));
    sendPaginated(res, users, total, page, limit, 'Users fetched');
  } catch (err) { next(err); }
});

// PUT /admin/users/:id/status
router.put('/users/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!user) return next(new AppError('User not found', 404));
    sendSuccess(res, { user }, 'User status updated');
  } catch (err) { next(err); }
});

// DELETE /admin/users/:id
router.delete('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return next(new AppError('User not found', 404));
    if (user.role === 'student') await Student.findOneAndDelete({ user: req.params.id });
    if (user.role === 'faculty') await Faculty.findOneAndDelete({ user: req.params.id });
    sendSuccess(res, {}, 'User deleted');
  } catch (err) { next(err); }
});

// GET /admin/departments
router.get('/departments', async (req, res, next) => {
  try {
    const departments = await Department.find().populate('head', 'name email');
    sendSuccess(res, { departments }, 'Departments fetched');
  } catch (err) { next(err); }
});

// POST /admin/departments
router.post('/departments', async (req, res, next) => {
  try {
    const dept = await Department.create(req.body);
    sendSuccess(res, { department: dept }, 'Department created', 201);
  } catch (err) { next(err); }
});

// PUT /admin/departments/:id
router.put('/departments/:id', async (req, res, next) => {
  try {
    const dept = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!dept) return next(new AppError('Department not found', 404));
    sendSuccess(res, { department: dept }, 'Department updated');
  } catch (err) { next(err); }
});

// DELETE /admin/departments/:id
router.delete('/departments/:id', async (req, res, next) => {
  try {
    await Department.findByIdAndDelete(req.params.id);
    sendSuccess(res, {}, 'Department deleted');
  } catch (err) { next(err); }
});

// GET /admin/reports/summary
router.get('/reports/summary', async (req, res, next) => {
  try {
    const [students, faculty, admins, classrooms, assignments, departments] = await Promise.all([
      User.countDocuments({ role: 'student', status: 'active' }),
      User.countDocuments({ role: 'faculty', status: 'active' }),
      User.countDocuments({ role: 'admin' }),
      Classroom.countDocuments(),
      Assignment.countDocuments(),
      Department.countDocuments(),
    ]);
    const liveClasses = await Classroom.countDocuments({ status: 'live' });
    sendSuccess(res, { summary: { students, faculty, admins, classrooms, assignments, departments, liveClasses } }, 'Summary fetched');
  } catch (err) { next(err); }
});

// GET /admin/reports
router.get('/reports', async (req, res, next) => {
  try {
    const { from, to, type } = req.query;
    const dateFilter = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to) dateFilter.$lte = new Date(to);

    const filter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
    const newUsers = await User.find(filter).select('name email role createdAt').sort({ createdAt: -1 }).limit(100);
    sendSuccess(res, { report: { newUsers, period: { from, to }, type } }, 'Report generated');
  } catch (err) { next(err); }
});

module.exports = router;
