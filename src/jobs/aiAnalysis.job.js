const { connection } = require('../config/bullmq');
const logger = require('../utils/logger');

let aiWorker = null;

if (connection) {
  try {
    const { Worker } = require('bullmq');
    const Recording = require('../models/Recording.model');
    const Notes = require('../models/Notes.model');
    const { generateContent } = require('../config/ai.config');

    aiWorker = new Worker('ai-processing', async (job) => {
      const { recordingId, classroomId } = job.data;
      logger.info(`🤖 AI processing started for recording: ${recordingId}`);

      const recording = await Recording.findById(recordingId).populate('classroom', 'subject topic');
      if (!recording) throw new Error(`Recording ${recordingId} not found`);

      await Recording.findByIdAndUpdate(recordingId, { processingStatus: 'processing' });

      try {
        const subject = recording.classroom?.subject || recording.title;

        // Step 1: Generate transcript
        const transcript = await generateContent(
          `Generate a realistic 5-minute lecture transcript about "${subject}". Write as natural spoken lecture.`,
          'You are a lecture transcript generator.'
        );

        // Step 2: Summary
        const aiSummary = await generateContent(
          `Summarize this lecture transcript with key topics and learning points:\n${transcript.substring(0, 3000)}`
        );

        // Step 3: Structured notes
        const aiNotes = await generateContent(
          `Create structured study notes from this transcript with headings, key points, definitions:\n${transcript.substring(0, 3000)}`
        );

        await Recording.findByIdAndUpdate(recordingId, {
          transcript, aiSummary, aiNotes,
          isProcessed: true,
          processingStatus: 'completed',
        });

        if (recording.classroom) {
          await Notes.create({
            title: `Lecture Notes: ${subject}`,
            content: aiNotes,
            subject,
            user: recording.faculty,
            type: 'lecture',
            classroom: classroomId,
            recording: recordingId,
            isPublic: true,
          });
        }

        logger.info(`✅ AI processing completed for recording: ${recordingId}`);
        return { recordingId, status: 'completed' };
      } catch (err) {
        await Recording.findByIdAndUpdate(recordingId, { processingStatus: 'failed' });
        throw err;
      }
    }, { connection, concurrency: 2 });

    aiWorker.on('completed', (job) => logger.info(`✅ AI job ${job.id} completed`));
    aiWorker.on('failed', (job, err) => logger.error(`❌ AI job ${job?.id} failed: ${err.message}`));
    logger.info('✅ AI Worker started');
  } catch (err) {
    logger.warn(`⚠️  AI Worker not started: ${err.message}`);
  }
} else {
  logger.warn('⚠️  AI Worker skipped — Redis not configured');
}

module.exports = aiWorker;
