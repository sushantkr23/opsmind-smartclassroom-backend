const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const User = require('../models/User.model');
const Student = require('../models/Student.model');
const Faculty = require('../models/Faculty.model');
const { sendSuccess, sendPaginated } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');
const { uploadImage } = require('../middlewares/upload.middleware');
const { uploadToCloudinary } = require('../services/cloud/cloudinary.service');

router.use(protect);

// GET /users/me
router.get('/me', async (req, res, next) => {
  try {
    let profile = null;
    if (req.user.role === 'student') {
      profile = await Student.findOne({ user: req.user._id });
    } else if (req.user.role === 'faculty') {
      profile = await Faculty.findOne({ user: req.user._id });
    }
    sendSuccess(res, { user: req.user, profile }, 'Profile fetched');
  } catch (err) { next(err); }
});

// PUT /users/me
router.put('/me', uploadImage.single('avatar'), async (req, res, next) => {
  try {
    const updates = {};
    ['name', 'phone'].forEach(f => { if (req.body[f]) updates[f] = req.body[f]; });
    if (req.file) {
      const result = await uploadToCloudinary(req.file.path, 'avatars', 'image');
      updates.avatar = result.url;
    }
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    sendSuccess(res, { user }, 'Profile updated');
  } catch (err) { next(err); }
});

// PUT /users/change-password
router.put('/change-password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) return next(new AppError('Current password incorrect', 401));
    user.password = newPassword;
    user.passwordChangedAt = new Date();
    await user.save();
    sendSuccess(res, {}, 'Password changed');
  } catch (err) { next(err); }
});

// GET /users/students - for faculty/admin to get students
router.get('/students', authorize('faculty', 'admin'), async (req, res, next) => {
  try {
    const { page = 1, limit = 20, department, semester } = req.query;
    const filter = { role: 'student', status: 'active' };
    if (department) filter.department = department;

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    sendPaginated(res, users, total, page, limit, 'Students fetched');
  } catch (err) { next(err); }
});

// GET /users/:id
router.get('/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new AppError('User not found', 404));
    sendSuccess(res, { user }, 'User fetched');
  } catch (err) { next(err); }
});

module.exports = router;
