const logger = require('../utils/logger');

module.exports = (io, socket) => {
  socket.on('whiteboard:join', ({ roomId }) => {
    socket.join(`whiteboard:${roomId}`);
  });

  socket.on('whiteboard:draw', ({ roomId, drawData }) => {
    socket.to(`whiteboard:${roomId}`).emit('whiteboard:draw', { drawData, userId: socket.user.id });
  });

  socket.on('whiteboard:clear', ({ roomId }) => {
    if (socket.user.role === 'faculty' || socket.user.role === 'admin') {
      io.to(`whiteboard:${roomId}`).emit('whiteboard:clear');
    }
  });

  socket.on('whiteboard:undo', ({ roomId }) => {
    socket.to(`whiteboard:${roomId}`).emit('whiteboard:undo', { userId: socket.user.id });
  });

  socket.on('whiteboard:tool-change', ({ roomId, tool, color, size }) => {
    socket.to(`whiteboard:${roomId}`).emit('whiteboard:tool-change', { userId: socket.user.id, tool, color, size });
  });
};
