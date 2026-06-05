const Classroom = require('../models/Classroom.model');
const logger = require('../utils/logger');

module.exports = (io, socket) => {
  // Join classroom room
  socket.on('classroom:join', async ({ roomId }) => {
    try {
      socket.join(`class:${roomId}`);
      socket.currentRoom = roomId;
      const classroom = await Classroom.findOne({ roomId }).populate('participants.user', 'name avatar role');
      const liveParticipants = classroom?.participants.filter(p => !p.leftAt) || [];

      // Also join semester:section room for targeted notifications
      if (classroom && socket.user.role === 'student') {
        socket.join(`sem:${classroom.semester}:sec:${classroom.section}`);
      }

      io.to(`class:${roomId}`).emit('classroom:participant-joined', { user: socket.user, participants: liveParticipants });
      logger.info(`${socket.user.name} joined room ${roomId}`);
    } catch (err) { logger.error(`classroom:join error: ${err.message}`); }
  });

  // Leave classroom room
  socket.on('classroom:leave', ({ roomId }) => {
    socket.leave(`class:${roomId}`);
    io.to(`class:${roomId}`).emit('classroom:participant-left', { userId: socket.user.id, name: socket.user.name });
    logger.info(`${socket.user.name} left room ${roomId}`);
  });

  // Chat message
  socket.on('classroom:chat', async ({ roomId, message }) => {
    try {
      if (!message?.trim()) return;
      const chatMessage = {
        id: Date.now().toString(),
        user: socket.user,
        message: message.trim(),
        timestamp: new Date(),
      };
      // Persist to DB
      await Classroom.findOneAndUpdate(
        { roomId },
        { $push: { chat: { user: socket.user.id, message: message.trim(), timestamp: new Date() } } }
      );
      io.to(`class:${roomId}`).emit('classroom:chat-message', chatMessage);
    } catch (err) { logger.error(`classroom:chat error: ${err.message}`); }
  });

  // WebRTC Signaling - offer
  socket.on('webrtc:offer', ({ roomId, offer, targetId }) => {
    socket.to(targetId || `class:${roomId}`).emit('webrtc:offer', { offer, senderId: socket.id, senderUser: socket.user });
  });

  // WebRTC Signaling - answer
  socket.on('webrtc:answer', ({ answer, targetId }) => {
    socket.to(targetId).emit('webrtc:answer', { answer, senderId: socket.id });
  });

  // WebRTC Signaling - ICE candidate
  socket.on('webrtc:ice-candidate', ({ candidate, targetId, roomId }) => {
    if (targetId) {
      socket.to(targetId).emit('webrtc:ice-candidate', { candidate, senderId: socket.id });
    } else {
      socket.to(`class:${roomId}`).emit('webrtc:ice-candidate', { candidate, senderId: socket.id });
    }
  });

  // Screen share toggle
  socket.on('classroom:screen-share', ({ roomId, isSharing }) => {
    socket.to(`class:${roomId}`).emit('classroom:screen-share', { userId: socket.user.id, name: socket.user.name, isSharing });
  });

  // Hand raise
  socket.on('classroom:raise-hand', ({ roomId }) => {
    io.to(`class:${roomId}`).emit('classroom:hand-raised', { userId: socket.user.id, name: socket.user.name });
  });

  // Mute/unmute broadcast
  socket.on('classroom:media-toggle', ({ roomId, audio, video }) => {
    socket.to(`class:${roomId}`).emit('classroom:media-toggle', { userId: socket.user.id, audio, video });
  });

  // Faculty kick participant
  socket.on('classroom:kick', ({ roomId, targetSocketId }) => {
    if (socket.user.role === 'faculty' || socket.user.role === 'admin') {
      io.to(targetSocketId).emit('classroom:kicked', { message: 'You have been removed by the instructor.' });
    }
  });

  socket.on('disconnect', () => {
    if (socket.currentRoom) {
      socket.to(`class:${socket.currentRoom}`).emit('classroom:participant-left', { userId: socket.user.id, name: socket.user.name });
    }
  });
};
