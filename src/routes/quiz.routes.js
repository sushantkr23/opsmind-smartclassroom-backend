const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const Quiz = require('../models/Quiz.model');
const { sendSuccess, sendPaginated } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');

router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 10, subject } = req.query;
    const filter = {};
    if (req.user.role === 'faculty') {
      filter.createdBy = req.user._id;
    } else {
      filter.$or = [
        { isPublished: true },
        { createdBy: req.user._id, type: 'ai' },
      ];
    }
    if (subject) filter.subject = new RegExp(subject, 'i');

    const total = await Quiz.countDocuments(filter);
    const quizzes = await Quiz.find(filter)
      .select('-questions.correctAnswer -questions.explanation')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    sendPaginated(res, quizzes, total, page, limit, 'Quizzes fetched');
  } catch (err) { next(err); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('createdBy', 'name');
    if (!quiz) return next(new AppError('Quiz not found', 404));
    // Hide answers for students
    if (req.user.role === 'student') {
      const safeQuiz = quiz.toObject();
      safeQuiz.questions = safeQuiz.questions.map(q => ({ ...q, correctAnswer: undefined, explanation: undefined }));
      return sendSuccess(res, { quiz: safeQuiz }, 'Quiz fetched');
    }
    sendSuccess(res, { quiz }, 'Quiz fetched');
  } catch (err) { next(err); }
});

router.post('/:id/submit', authorize('student'), async (req, res, next) => {
  try {
    const { answers, timeTaken } = req.body;
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return next(new AppError('Quiz not found', 404));

    const alreadyAttempted = quiz.attempts.find(a => a.student.toString() === req.user._id.toString());
    if (alreadyAttempted) return next(new AppError('Already attempted', 400));

    let score = 0;
    const evaluated = answers.map((ans, idx) => {
      const question = quiz.questions[idx];
      const isCorrect = question && ans.selectedAnswer === question.correctAnswer;
      if (isCorrect) score += question.marks || 1;
      return { questionIndex: idx, selectedAnswer: ans.selectedAnswer, isCorrect };
    });

    const percentage = quiz.totalMarks ? Math.round((score / quiz.totalMarks) * 100) : 0;
    quiz.attempts.push({ student: req.user._id, answers: evaluated, score, percentage, timeTaken });
    await quiz.save();

    sendSuccess(res, { score, percentage, totalMarks: quiz.totalMarks, correctAnswers: evaluated.filter(a => a.isCorrect).length }, 'Quiz submitted');
  } catch (err) { next(err); }
});

router.put('/:id/publish', authorize('faculty', 'admin'), async (req, res, next) => {
  try {
    const quiz = await Quiz.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      { isPublished: true }, { new: true }
    );
    if (!quiz) return next(new AppError('Quiz not found', 404));
    sendSuccess(res, { quiz }, 'Quiz published');
  } catch (err) { next(err); }
});

router.delete('/:id', authorize('faculty', 'admin'), async (req, res, next) => {
  try {
    await Quiz.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    sendSuccess(res, {}, 'Quiz deleted');
  } catch (err) { next(err); }
});

module.exports = router;
