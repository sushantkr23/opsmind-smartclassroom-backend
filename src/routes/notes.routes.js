const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const Notes = require('../models/Notes.model');
const { sendSuccess, sendPaginated } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 10, subject, type } = req.query;
    const filter = { $or: [{ user: req.user._id }, { isPublic: true }] };
    if (subject) filter.subject = new RegExp(subject, 'i');
    if (type) filter.type = type;

    const total = await Notes.countDocuments(filter);
    const notes = await Notes.find(filter)
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    sendPaginated(res, notes, total, page, limit, 'Notes fetched');
  } catch (err) { next(err); }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, content, subject, type, tags, isPublic, classroomId } = req.body;
    const notes = await Notes.create({
      title, content, subject, type: type || 'manual', tags, isPublic,
      user: req.user._id,
      ...(classroomId && { classroom: classroomId }),
    });
    sendSuccess(res, { notes }, 'Notes created', 201);
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const notes = await Notes.findById(req.params.id).populate('user', 'name avatar');
    if (!notes) return next(new AppError('Notes not found', 404));
    if (!notes.isPublic && notes.user._id.toString() !== req.user._id.toString()) {
      return next(new AppError('Access denied', 403));
    }
    sendSuccess(res, { notes }, 'Notes fetched');
  } catch (err) { next(err); }
});

router.put('/:id', async (req, res, next) => {
  try {
    const notes = await Notes.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body, { new: true }
    );
    if (!notes) return next(new AppError('Notes not found', 404));
    sendSuccess(res, { notes }, 'Notes updated');
  } catch (err) { next(err); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await Notes.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    sendSuccess(res, {}, 'Notes deleted');
  } catch (err) { next(err); }
});

module.exports = router;
