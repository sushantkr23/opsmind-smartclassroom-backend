const Recording = require('../../models/Recording.model');
const Classroom = require('../../models/Classroom.model');
const { sendSuccess, sendPaginated } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');
const { uploadToCloudinary } = require('../../services/cloud/cloudinary.service');
const { openai, AI_CONFIG } = require('../../config/ai.config');
const { aiProcessingQueue } = require('../../config/bullmq');
const logger = require('../../utils/logger');

// GET /recordings
const getRecordings = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const filter = {};
    if (req.user.role === 'faculty') filter.faculty = req.user._id;

    const total = await Recording.countDocuments(filter);
    const recordings = await Recording.find(filter)
      .populate('faculty', 'name email')
      .populate('classroom', 'subject section date')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    sendPaginated(res, recordings, total, page, limit, 'Recordings fetched');
  } catch (err) { next(err); }
};

// GET /recordings/:id
const getRecordingById = async (req, res, next) => {
  try {
    const recording = await Recording.findById(req.params.id)
      .populate('faculty', 'name email')
      .populate('classroom', 'subject section date topic');
    if (!recording) return next(new AppError('Recording not found', 404));

    // Increment views
    await Recording.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
    sendSuccess(res, { recording }, 'Recording fetched');
  } catch (err) { next(err); }
};

// POST /recordings/start/:classId
const startRecording = async (req, res, next) => {
  try {
    const classroom = await Classroom.findOne({ _id: req.params.classId, faculty: req.user._id });
    if (!classroom) return next(new AppError('Classroom not found', 404));

    // Mark classroom as being recorded
    classroom.isRecorded = true;
    await classroom.save();

    sendSuccess(res, { classId: req.params.classId, message: 'Recording started (save stream on client)' }, 'Recording started');
  } catch (err) { next(err); }
};

// POST /recordings/stop/:classId - receives video blob upload
const stopRecording = async (req, res, next) => {
  try {
    const classroom = await Classroom.findById(req.params.classId)
      .populate('faculty', 'name');
    if (!classroom) return next(new AppError('Classroom not found', 404));

    if (!req.file) return next(new AppError('Video file required', 400));

    // Upload to Cloudinary
    const result = await uploadToCloudinary(req.file.path, 'recordings', 'video');

    const recording = await Recording.create({
      classroom: classroom._id,
      faculty: req.user._id,
      title: `${classroom.subject} - ${new Date(classroom.date).toLocaleDateString()}`,
      url: result.url,
      cloudinaryId: result.publicId,
      size: result.size,
      processingStatus: 'pending',
    });

    classroom.recording = recording._id;
    await classroom.save();

    // Queue AI processing if Redis available
    if (aiProcessingQueue) {
      try {
        await aiProcessingQueue.add('process-recording', { recordingId: recording._id, classroomId: classroom._id }, { delay: 2000 });
      } catch (_) {}
    }

    sendSuccess(res, { recording }, 'Recording saved. AI processing queued.', 201);
  } catch (err) { next(err); }
};

// DELETE /recordings/:id
const deleteRecording = async (req, res, next) => {
  try {
    const recording = await Recording.findOneAndDelete({ _id: req.params.id, faculty: req.user._id });
    if (!recording) return next(new AppError('Recording not found', 404));
    sendSuccess(res, {}, 'Recording deleted');
  } catch (err) { next(err); }
};

// GET /recordings/:id/transcript
const getTranscript = async (req, res, next) => {
  try {
    const recording = await Recording.findById(req.params.id).select('transcript processingStatus');
    if (!recording) return next(new AppError('Recording not found', 404));
    if (!recording.transcript) return next(new AppError(recording.processingStatus === 'processing' ? 'Transcript being generated...' : 'Transcript not available', 404));
    sendSuccess(res, { transcript: recording.transcript }, 'Transcript fetched');
  } catch (err) { next(err); }
};

// GET /recordings/:id/ai-notes
const getAINotes = async (req, res, next) => {
  try {
    const recording = await Recording.findById(req.params.id).select('aiNotes aiSummary processingStatus title');
    if (!recording) return next(new AppError('Recording not found', 404));
    if (!recording.aiNotes) return next(new AppError('AI notes not generated yet', 404));
    sendSuccess(res, { aiNotes: recording.aiNotes, aiSummary: recording.aiSummary }, 'AI notes fetched');
  } catch (err) { next(err); }
};

// GET /recordings/:id/download
const downloadRecording = async (req, res, next) => {
  try {
    const recording = await Recording.findById(req.params.id).select('url title');
    if (!recording) return next(new AppError('Recording not found', 404));
    res.redirect(recording.url);
  } catch (err) { next(err); }
};

module.exports = { getRecordings, getRecordingById, startRecording, stopRecording, deleteRecording, getTranscript, getAINotes, downloadRecording };
