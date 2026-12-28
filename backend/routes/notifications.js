import express from 'express';
import notificationService from '../services/notificationService.js';
import authenticateToken from '../middlewares/auth.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/', async (req, res, next) => {
  try {
    const data = await notificationService.getNotifications(req.user.role, req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/mark-read', async (req, res, next) => {
  try {
    await notificationService.markAsRead(req.user.role, req.user.id);
    res.json({ success: true, message: 'Notifications marked as read' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/mark-read', async (req, res, next) => {
  try {
    await notificationService.markReadById(req.params.id, req.user.role, req.user.id);
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) {
    next(err);
  }
});

router.get('/unread-count', async (req, res, next) => {
  try {
    const count = await notificationService.getUnreadCount(req.user.role, req.user.id);
    res.json({ success: true, count });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await notificationService.deleteNotification(req.params.id, req.user.role, req.user.id);
    res.json({ success: true, message: 'Notification deleted' });
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    await notificationService.clearAllNotifications(req.user.role, req.user.id);
    res.json({ success: true, message: 'All notifications cleared' });
  } catch (err) {
    next(err);
  }
});

export default router;
