const { Server } = require('socket.io');
const { socketAuthMiddleware } = require('../middlewares/socketAuth.middleware');
const classroomSocket = require('../sockets/classroom.socket');
const notificationSocket = require('../sockets/notification.socket');
const whiteboardSocket = require('../sockets/whiteboard.socket');
const analyticsSocket = require('../sockets/analytics.socket');
const logger = require('../utils/logger');

let io = null;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  // Auth middleware
  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} | User: ${socket.user?.id}`);

    // Join user's personal room
    socket.join(`user:${socket.user.id}`);

    if(
      socket.user.role === 'student' &&
      socket.user.semester &&
      socket.user.section
    ){
      socket.join(
          `sem:${socket.user.semester}:sec:${socket.user.section}`
      );
    }

    // Register socket handlers
    classroomSocket(io, socket);
    notificationSocket(io, socket);
    whiteboardSocket(io, socket);
    analyticsSocket(io, socket);

    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });
  });

  logger.info('✅ Socket.io initialized');
  return io;
};

const getIO = () => {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
};

module.exports = { initSocket, getIO };
