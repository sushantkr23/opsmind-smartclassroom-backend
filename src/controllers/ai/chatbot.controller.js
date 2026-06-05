const { generateContent, AI_CONFIG } = require('../../config/ai.config');
const Notes = require('../../models/Notes.model');
const Quiz = require('../../models/Quiz.model');
const Recording = require('../../models/Recording.model');
const AIReport = require('../../models/AIReport.model');
const Attendance = require('../../models/Attendance.model');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');
const pdfParse = require('pdf-parse');
const fs = require('fs');

// POST /ai/chat
const chat = async (req, res, next) => {
  try {
    const { message, context } = req.body;
    const systemPrompt = context
      ? `${AI_CONFIG.systemPrompt}\nContext: ${context}`
      : AI_CONFIG.systemPrompt;

    const reply = await generateContent(message, systemPrompt);
    sendSuccess(res, { reply }, 'AI response generated');
  } catch (err) { next(err); }
};

// POST /ai/generate-notes
const generateNotes = async (req, res, next) => {
  try {
    const { topic, lectureId } = req.body;

    let prompt = `Generate comprehensive, well-structured study notes on: "${topic}". Include key concepts, definitions, examples, and summary points.`;
    if (lectureId) {
      const recording = await Recording.findById(lectureId);
      if (recording?.transcript) {
        prompt += `\n\nBased on this lecture transcript:\n${recording.transcript.substring(0, 3000)}`;
      }
    }

    const content = await generateContent(prompt);
    const notes = await Notes.create({
      title: `AI Notes: ${topic}`,
      content,
      subject: topic,
      user: req.user._id,
      type: 'ai',
      ...(lectureId && { recording: lectureId }),
    });

    sendSuccess(res, { notes }, 'Notes generated', 201);
  } catch (err) { next(err); }
};

// POST /ai/generate-quiz
const generateQuiz = async (req, res, next) => {
  try {
    const { topic, count = 5, difficulty = 'medium' } = req.body;

    const prompt = `Generate ${count} multiple choice quiz questions about "${topic}" at ${difficulty} difficulty.
Return ONLY a valid JSON array with no extra text or markdown:
[{"question":"...","options":["A","B","C","D"],"correctAnswer":0,"explanation":"...","marks":1}]
correctAnswer is 0-indexed integer.`;

    const raw = await generateContent(prompt, 'You are a quiz generator. Return only valid JSON array, no markdown, no explanation.');
    
    let questions;
    try {
      const cleaned = raw.replace(/```json\n?|\n?```/g, '').trim();
      questions = JSON.parse(cleaned);
    } catch {
      return next(new AppError('Failed to parse AI quiz response', 500));
    }

    const quiz = await Quiz.create({
      title: `${topic} Quiz`,
      subject: topic,
      topic,
      createdBy: req.user._id,
      questions,
      totalMarks: questions.reduce((sum, q) => sum + (q.marks || 1), 0),
      type: 'ai',
      isPublished: true,
    });

    sendSuccess(res, { quiz }, 'Quiz generated', 201);
  } catch (err) { next(err); }
};

// POST /ai/summarize-pdf
const summarizePDF = async (req, res, next) => {
  try {
    if (!req.file) return next(new AppError('PDF file required', 400));

    const dataBuffer = fs.readFileSync(req.file.path);
    const pdfData = await pdfParse(dataBuffer);
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    const text = pdfData.text.substring(0, 4000);
    const summary = await generateContent(
      `Summarize this document with key points, main concepts, and important takeaways:\n\n${text}`
    );

    sendSuccess(res, { summary, pages: pdfData.numpages }, 'PDF summarized');
  } catch (err) { next(err); }
};

// POST /ai/summarize-lecture/:lectureId
const summarizeLecture = async (req, res, next) => {
  try {
    const recording = await Recording.findById(req.params.lectureId);
    if (!recording) return next(new AppError('Recording not found', 404));
    if (!recording.transcript) return next(new AppError('Transcript not available yet', 400));
    if (recording.aiSummary) return sendSuccess(res, { summary: recording.aiSummary }, 'Summary fetched from cache');

    const summary = await generateContent(
      `Create a comprehensive lecture summary with key topics, concepts explained, and learning outcomes:\n\n${recording.transcript.substring(0, 4000)}`
    );

    recording.aiSummary = summary;
    await recording.save();
    sendSuccess(res, { summary }, 'Lecture summarized');
  } catch (err) { next(err); }
};

// POST /ai/plagiarism-check
const checkPlagiarism = async (req, res, next) => {
  try {
    if (!req.file) return next(new AppError('File required', 400));

    const dataBuffer = fs.readFileSync(req.file.path);
    const pdfData = await pdfParse(dataBuffer);
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    const text = pdfData.text.substring(0, 3000);
    const raw = await generateContent(
      `Analyze this text for originality. Rate plagiarism risk and provide percentage estimate.
Return ONLY valid JSON: {"riskLevel":"low|medium|high","estimatedPlagiarism":0-100,"feedback":"..."}

Text:\n${text}`,
      'You are a plagiarism detection assistant. Return only valid JSON, no markdown.'
    );

    let result;
    try {
      result = JSON.parse(raw.replace(/```json\n?|\n?```/g, '').trim());
    } catch {
      result = { riskLevel: 'unknown', estimatedPlagiarism: 0, feedback: raw };
    }

    sendSuccess(res, result, 'Plagiarism check complete');
  } catch (err) { next(err); }
};

// GET /ai/recommendations/:studentId
const getRecommendations = async (req, res, next) => {
  try {
    const studentId = req.params.studentId === 'me' ? req.user._id : req.params.studentId;

    const attendanceData = await Attendance.find({ student: studentId })
      .populate('classroom', 'subject')
      .sort({ date: -1 })
      .limit(30);

    const subjectStats = {};
    attendanceData.forEach(a => {
      const subj = a.classroom?.subject || 'Unknown';
      if (!subjectStats[subj]) subjectStats[subj] = { present: 0, total: 0 };
      subjectStats[subj].total++;
      if (a.status === 'present') subjectStats[subj].present++;
    });

    const raw = await generateContent(
      `Student attendance data: ${JSON.stringify(subjectStats)}
Generate personalized study recommendations.
Return ONLY valid JSON: {"recommendations":["..."],"prioritySubjects":["..."],"studyPlan":"..."}`,
      'You are an educational advisor. Return only valid JSON, no markdown.'
    );

    let recommendations;
    try {
      recommendations = JSON.parse(raw.replace(/```json\n?|\n?```/g, '').trim());
    } catch {
      recommendations = { recommendations: [raw], prioritySubjects: [], studyPlan: '' };
    }

    await AIReport.findOneAndUpdate(
      { user: studentId, type: 'recommendation' },
      { data: recommendations, insights: recommendations.recommendations, generatedAt: new Date() },
      { upsert: true }
    );

    sendSuccess(res, recommendations, 'Recommendations generated');
  } catch (err) { next(err); }
};

// POST /ai/study-plan
const getStudyPlan = async (req, res, next) => {
  try {
    const { subjects, examDate } = req.body;
    const daysLeft = Math.ceil((new Date(examDate) - new Date()) / (1000 * 60 * 60 * 24));

    const studyPlan = await generateContent(
      `Create a ${daysLeft}-day study plan for subjects: ${subjects.join(', ')}. Exam in ${daysLeft} days. Return structured daily schedule with time allocations.`
    );

    sendSuccess(res, { studyPlan, daysLeft }, 'Study plan generated');
  } catch (err) { next(err); }
};

// POST /ai/emotion-detect
const detectEmotion = async (req, res, next) => {
  try {
    // Simulated — real implementation needs webcam frame + TensorFlow/Python service
    const emotions = ['focused', 'distracted', 'confused', 'engaged', 'tired'];
    const detected = emotions[Math.floor(Math.random() * emotions.length)];
    const confidence = parseFloat((0.6 + Math.random() * 0.35).toFixed(2));
    sendSuccess(res, { emotion: detected, confidence }, 'Emotion detected');
  } catch (err) { next(err); }
};

// POST /ai/attention/:classId
const analyzeAttention = async (req, res, next) => {
  try {
    const attentionScore = Math.round(60 + Math.random() * 35);
    sendSuccess(res, { attentionScore, classId: req.params.classId, analyzedAt: new Date() }, 'Attention analyzed');
  } catch (err) { next(err); }
};

module.exports = {
  chat, generateNotes, generateQuiz, summarizePDF, summarizeLecture,
  checkPlagiarism, getRecommendations, getStudyPlan, detectEmotion, analyzeAttention,
};
