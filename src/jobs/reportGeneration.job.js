const { connection } = require('../config/bullmq');
const logger = require('../utils/logger');

let analyticsWorker = null;

if (connection) {
  try {
    const { Worker } = require('bullmq');
    const Classroom = require('../models/Classroom.model');
    const Attendance = require('../models/Attendance.model');
    const Student = require('../models/Student.model');

    analyticsWorker = new Worker('analytics', async (job) => {
      if (job.name === 'generate-class-analytics') {
        const { classroomId } = job.data;
        const classroom = await Classroom.findById(classroomId);
        if (!classroom) throw new Error(`Classroom ${classroomId} not found`);

        const attendanceRecords = await Attendance.find({ classroom: classroomId });
        const totalStudents = classroom.participants.length || 1;
        const presentCount = attendanceRecords.filter(a => a.status === 'present').length;

        const engagementScore = Math.min(
          Math.round(
            classroom.participants.reduce((sum, p) => sum + (p.duration || 0), 0) /
            (totalStudents * (classroom.duration || 60)) * 100
          ), 100
        );

        classroom.engagementScore = engagementScore;
        await classroom.save();

        for (const record of attendanceRecords) {
          const inc = { 'attendanceStats.totalClasses': 1 };
          if (record.status === 'present') inc['attendanceStats.attendedClasses'] = 1;
          await Student.findOneAndUpdate({ user: record.student }, { $inc: inc });
        }

        logger.info(`✅ Analytics generated for classroom: ${classroomId}`);
        return { classroomId, engagementScore };
      }
    }, { connection, concurrency: 3 });

    analyticsWorker.on('completed', (job) => logger.info(`✅ Analytics job ${job.id} completed`));
    analyticsWorker.on('failed', (job, err) => logger.error(`❌ Analytics job ${job?.id} failed: ${err.message}`));
    logger.info('✅ Analytics Worker started');
  } catch (err) {
    logger.warn(`⚠️  Analytics Worker not started: ${err.message}`);
  }
} else {
  logger.warn('⚠️  Analytics Worker skipped — Redis not configured');
}

module.exports = analyticsWorker;
