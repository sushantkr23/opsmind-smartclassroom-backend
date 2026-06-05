const Notification = require('../models/Notification.model');
const logger = require('../utils/logger');

module.exports = (io, socket) => {
  // Join role room for broadcast notifications
  socket.join(`role:${socket.user.role}`);

  // Mark notification as read via socket
  socket.on('notification:read', async ({ notificationId }) => {
    try {
      await Notification.findOneAndUpdate(
        { _id: notificationId, recipient: socket.user.id },
        { isRead: true, readAt: new Date() }
      );
      socket.emit('notification:read-ack', { notificationId });
    } catch (err) { logger.error(`notification:read error: ${err.message}`); }
  });

  // Get unread count on connect
  socket.on('notification:get-count', async () => {
    try {
      const count = await Notification.countDocuments({ recipient: socket.user.id, isRead: false });
      socket.emit('notification:count', { count });
    } catch (err) { logger.error(`notification:get-count error: ${err.message}`); }
  });
};
