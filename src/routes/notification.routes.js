const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { getNotifications, markRead, markAllRead, deleteNotification, getUnreadCount } = require('../controllers/notifications/sendNotification.controller');

router.use(protect);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/read-all', markAllRead);
router.put('/:id/read', markRead);
router.delete('/:id', deleteNotification);
router.put('/preferences', (req, res) => res.json({ success: true, message: 'Preferences saved' }));

module.exports = router;
