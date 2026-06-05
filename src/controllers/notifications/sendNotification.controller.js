const Notification = require('../../models/Notification.model');
const { sendSuccess, sendPaginated } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

// GET /notifications
const getNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, unread } = req.query;
    const filter = { recipient: req.user._id };
    if (unread === 'true') filter.isRead = false;

    const total = await Notification.countDocuments(filter);
    const notifications = await Notification.find(filter)
      .populate('sender', 'name avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    sendPaginated(res, notifications, total, page, limit, 'Notifications fetched');
  } catch (err) { next(err); }
};

// PUT /notifications/:id/read
const markRead = async (req, res, next) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true, readAt: new Date() }
    );
    sendSuccess(res, {}, 'Marked as read');
  } catch (err) { next(err); }
};

// PUT /notifications/read-all
const markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true, readAt: new Date() });
    sendSuccess(res, {}, 'All notifications marked as read');
  } catch (err) { next(err); }
};

// DELETE /notifications/:id
const deleteNotification = async (req, res, next) => {
  try {
    await Notification.findOneAndDelete({ _id: req.params.id, recipient: req.user._id });
    sendSuccess(res, {}, 'Notification deleted');
  } catch (err) { next(err); }
};

// GET /notifications/unread-count
const getUnreadCount = async (req, res, next) => {
  try {
    const count = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
    sendSuccess(res, { count }, 'Unread count fetched');
  } catch (err) { next(err); }
};

module.exports = { getNotifications, markRead, markAllRead, deleteNotification, getUnreadCount };
