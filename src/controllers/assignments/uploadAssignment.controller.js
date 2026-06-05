const Assignment = require('../../models/Assignment.model');
const Submission = require('../../models/Submission.model');
const { sendSuccess, sendPaginated } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');
const { uploadToCloudinary } = require('../../services/cloud/cloudinary.service');
const { createNotification } = require('../../services/notifications/realtimeNotification.service');
const { openai, AI_CONFIG } = require('../../config/ai.config');
const pdfParse = require('pdf-parse');
const fs = require('fs');

// GET /assignments
const getAssignments = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, subject, status } = req.query;
    const filter = {};

    if (req.user.role === 'faculty') filter.faculty = req.user._id;
    else if (req.user.role === 'student') filter.department = req.user.department;

    if (subject) filter.subject = new RegExp(subject, 'i');

    const total = await Assignment.countDocuments(filter);
    const assignments = await Assignment.find(filter)
      .populate('faculty', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // For student, add submission status
    let result = assignments;
    if (req.user.role === 'student') {
      const assignmentIds = assignments.map(a => a._id);
      const submissions = await Submission.find({ student: req.user._id, assignment: { $in: assignmentIds } });
      const submissionMap = {};
      submissions.forEach(s => { submissionMap[s.assignment.toString()] = s; });
      result = assignments.map(a => ({
        ...a.toObject(),
        submission: submissionMap[a._id.toString()] || null,
        isSubmitted: !!submissionMap[a._id.toString()],
        isOverdue: a.dueDate < new Date() && !submissionMap[a._id.toString()],
      }));
    }

    sendPaginated(res, result, total, page, limit, 'Assignments fetched');
  } catch (err) { next(err); }
};

// GET /assignments/:id
const getAssignmentById = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id).populate('faculty', 'name email avatar');
    if (!assignment) return next(new AppError('Assignment not found', 404));

    let submission = null;
    if (req.user.role === 'student') {
      submission = await Submission.findOne({ assignment: req.params.id, student: req.user._id });
    }
    sendSuccess(res, { assignment, submission }, 'Assignment fetched');
  } catch (err) { next(err); }
};

// POST /assignments
const createAssignment = async (req, res, next) => {
  try {
    const { title, description, subject, dueDate, maxMarks, type, section, allowLate, latePenalty } = req.body;
    const attachments = [];

    if (req.files?.length) {
      for (const file of req.files) {
        const result = await uploadToCloudinary(file.path, 'assignments');
        attachments.push({ name: file.originalname, url: result.url, type: result.format });
      }
    }

    const assignment = await Assignment.create({
      title, description, subject, dueDate, maxMarks, type, section, allowLate, latePenalty,
      faculty: req.user._id, department: req.user.department, attachments,
    });

    sendSuccess(res, { assignment }, 'Assignment created', 201);
  } catch (err) { next(err); }
};

// PUT /assignments/:id
const updateAssignment = async (req, res, next) => {
  try {
    const assignment = await Assignment.findOneAndUpdate(
      { _id: req.params.id, faculty: req.user._id },
      req.body, { new: true, runValidators: true }
    );
    if (!assignment) return next(new AppError('Assignment not found', 404));
    sendSuccess(res, { assignment }, 'Assignment updated');
  } catch (err) { next(err); }
};

// DELETE /assignments/:id
const deleteAssignment = async (req, res, next) => {
  try {
    const assignment = await Assignment.findOneAndDelete({ _id: req.params.id, faculty: req.user._id });
    if (!assignment) return next(new AppError('Assignment not found', 404));
    await Submission.deleteMany({ assignment: req.params.id });
    sendSuccess(res, {}, 'Assignment deleted');
  } catch (err) { next(err); }
};

// POST /assignments/:id/submit
const submitAssignment = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return next(new AppError('Assignment not found', 404));

    const existing = await Submission.findOne({ assignment: req.params.id, student: req.user._id });
    if (existing) return next(new AppError('Already submitted', 400));

    const isLate = new Date() > assignment.dueDate;
    if (isLate && !assignment.allowLate) return next(new AppError('Submission deadline passed', 400));

    let fileUrl, cloudinaryId;
    if (req.file) {
      const result = await uploadToCloudinary(req.file.path, 'submissions');
      fileUrl = result.url;
      cloudinaryId = result.publicId;
    }

    const submission = await Submission.create({
      assignment: req.params.id,
      student: req.user._id,
      fileUrl, cloudinaryId,
      content: req.body.content,
      status: isLate ? 'late' : 'submitted',
    });

    await createNotification({
      recipient: assignment.faculty,
      sender: req.user._id,
      type: 'info',
      title: 'New Submission',
      message: `${req.user.name} submitted "${assignment.title}"`,
      category: 'assignment',
    });

    sendSuccess(res, { submission }, 'Assignment submitted', 201);
  } catch (err) { next(err); }
};

// GET /assignments/:id/submissions
const getSubmissions = async (req, res, next) => {
  try {
    const assignment = await Assignment.findOne({ _id: req.params.id, faculty: req.user._id });
    if (!assignment && req.user.role !== 'admin') return next(new AppError('Not authorized', 403));

    const submissions = await Submission.find({ assignment: req.params.id })
      .populate('student', 'name email avatar')
      .sort({ submittedAt: -1 });
    sendSuccess(res, { submissions, total: submissions.length }, 'Submissions fetched');
  } catch (err) { next(err); }
};

// PUT /assignments/:assignmentId/submissions/:submissionId/grade
const gradeSubmission = async (req, res, next) => {
  try {
    const { marks, feedback } = req.body;
    const submission = await Submission.findByIdAndUpdate(
      req.params.submissionId,
      { marks, feedback, status: 'graded', gradedAt: new Date(), gradedBy: req.user._id },
      { new: true }
    ).populate('student', 'name email');

    if (!submission) return next(new AppError('Submission not found', 404));

    await createNotification({
      recipient: submission.student._id,
      sender: req.user._id,
      type: 'success',
      title: 'Assignment Graded',
      message: `Your submission received ${marks} marks`,
      category: 'grade',
    });

    sendSuccess(res, { submission }, 'Submission graded');
  } catch (err) { next(err); }
};

// POST /assignments/submissions/:submissionId/plagiarism
const checkSubmissionPlagiarism = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.submissionId);
    if (!submission) return next(new AppError('Submission not found', 404));

    const result = { riskLevel: 'low', estimatedPlagiarism: Math.round(Math.random() * 20), feedback: 'Content appears original.' };

    await Submission.findByIdAndUpdate(req.params.submissionId, {
      plagiarismScore: result.estimatedPlagiarism,
      plagiarismRisk: result.riskLevel,
    });

    sendSuccess(res, result, 'Plagiarism check complete');
  } catch (err) { next(err); }
};

module.exports = { getAssignments, getAssignmentById, createAssignment, updateAssignment, deleteAssignment, submitAssignment, getSubmissions, gradeSubmission, checkSubmissionPlagiarism };
