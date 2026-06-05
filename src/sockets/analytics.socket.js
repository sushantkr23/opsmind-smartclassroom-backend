const Classroom = require('../models/Classroom.model');
const logger = require('../utils/logger');

module.exports = (io, socket) => {
  // Real-time attention/engagement update from client AI processing
  socket.on('analytics:attention', async ({ roomId, score }) => {
    try {
      socket.to(`class:${roomId}`).emit('analytics:attention-update', {
        userId: socket.user.id, score, timestamp: new Date(),
      });

      // Update classroom engagement score (rolling avg)
      if (socket.user.role === 'faculty') {
        await Classroom.findOneAndUpdate(
          { roomId },
          { $set: { engagementScore: Math.round(score) } }
        );
      }
    } catch (err) { logger.error(`analytics:attention error: ${err.message}`); }
  });

  // Participant duration ping (every 60s from client)
  socket.on('analytics:ping', async ({ classroomId }) => {
    try {
      await Classroom.findOneAndUpdate(
        { _id: classroomId, 'participants.user': socket.user.id },
        { $inc: { 'participants.$.duration': 1 } } // +1 minute
      );
    } catch (err) { logger.error(`analytics:ping error: ${err.message}`); }
  });

  socket.on('analytics:join-room', ({ roomId }) => {
    socket.join(`analytics:${roomId}`);
  });
};
