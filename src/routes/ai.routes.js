const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { uploadPDF } = require('../middlewares/upload.middleware');
const {
  chat, generateNotes, generateQuiz, summarizePDF, summarizeLecture,
  checkPlagiarism, getRecommendations, getStudyPlan, detectEmotion, analyzeAttention,
} = require('../controllers/ai/chatbot.controller');

router.use(protect);

router.post('/chat', chat);
router.post('/generate-notes', generateNotes);
router.post('/generate-quiz', generateQuiz);
router.post('/summarize-pdf', uploadPDF.single('file'), summarizePDF);
router.post('/summarize-lecture/:lectureId', summarizeLecture);
router.post('/plagiarism-check', uploadPDF.single('file'), checkPlagiarism);
router.get('/recommendations/:studentId', getRecommendations);
router.post('/study-plan', getStudyPlan);
router.post('/emotion-detect', detectEmotion);
router.post('/attention/:classId', analyzeAttention);

module.exports = router;
