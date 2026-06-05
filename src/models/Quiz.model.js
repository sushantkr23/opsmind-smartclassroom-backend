const mongoose = require('mongoose');

const quizSchema = new mongoose.Schema({
  title: { type: String, required: true },
  subject: { type: String, required: true },
  topic: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['ai', 'manual'], default: 'ai' },
  questions: [{
    question: { type: String, required: true },
    options: [{ type: String }],
    correctAnswer: { type: Number, required: true },
    explanation: { type: String },
    marks: { type: Number, default: 1 },
  }],
  totalMarks: { type: Number, default: 0 },
  duration: { type: Number, default: 30 }, // minutes
  attempts: [{
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    answers: [{ questionIndex: Number, selectedAnswer: Number, isCorrect: Boolean }],
    score: { type: Number },
    percentage: { type: Number },
    timeTaken: { type: Number },
    completedAt: { type: Date, default: Date.now },
  }],
  isPublished: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Quiz', quizSchema);
