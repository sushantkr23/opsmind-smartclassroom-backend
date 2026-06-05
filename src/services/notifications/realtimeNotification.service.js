const Notification = require('../../models/Notification.model');
const logger = require('../../utils/logger');

let io = null;

const setIO = (socketIO) => { io = socketIO; };

const createNotification = async ({ recipient, sender, type, title, message, link, category }) => {
  const notification = await Notification.create({ recipient, sender, type, title, message, link, category });

  if (io) {
    io.to(`user:${recipient}`).emit('notification:new', {
      id: notification._id,
      type, title, message, link, category,
      createdAt: notification.createdAt,
    });
  }

  return notification;
};

const broadcastToRole = async (role, payload) => {
  if (io) io.to(`role:${role}`).emit('notification:new', payload);
};

module.exports = { setIO, createNotification, broadcastToRole };
