import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import techService from '../services/techService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads', 'tasks');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/png',
      'image/jpg',
      'image/jpeg',
      'image/webp',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
      'text/plain'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Invalid file type.', 400, 'INVALID_FILE_TYPE'));
    }
  }
});

router.use(authenticateToken);

router.post('/upload', upload.single('file'), (req, res, next) => {
  if (!req.file) return next(new AppError('No file uploaded.', 400, 'VALIDATION_ERROR'));
  const url = `${req.protocol}://${req.get('host')}/uploads/tasks/${req.file.filename}`;
  res.json({ success: true, url, name: req.file.originalname });
});

router.get('/overview', async (req, res, next) => {
  try {
    const data = await techService.getOverview();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/groups', async (req, res, next) => {
  try {
    const data = await techService.getGroups();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/groups', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const { name, description } = req.body || {};
    const data = await techService.createGroup(name, description, req.user.id);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.put('/groups/:id', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const { name, description } = req.body || {};
    const data = await techService.updateGroup(req.params.id, name, description, req.user.id);
    if (!data) return next(new AppError('Group not found.', 404, 'NOT_FOUND'));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.delete('/groups/:id', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    await techService.deleteGroup(req.params.id, req.user.id);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/tasks', async (req, res, next) => {
  try {
    const data = await techService.getTasks(req.user.id, req.user.role);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const data = await techService.createTask(req.body || {}, req.user.id, req.user.name);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.put('/tasks/:id', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const data = await techService.updateTask(req.params.id, req.body || {}, req.user.id, req.user.name);
    if (!data) return next(new AppError('Task not found.', 404, 'NOT_FOUND'));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.delete('/tasks/:id', async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    await techService.deleteTask(req.params.id, req.user.id);
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
});

router.get('/tasks/:id', async (req, res, next) => {
  try {
    const data = await techService.getTaskDetails(req.params.id, req.user.id, req.user.role);
    if (!data) return next(new AppError('Task not found.', 404, 'NOT_FOUND'));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:id/mark-read', async (req, res, next) => {
  try {
    await techService.markTaskAsRead(req.params.id, req.user.role);
    res.json({ success: true, message: 'Read' });
  } catch (err) {
    next(err);
  }
});

router.put('/tasks/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const data = await techService.updateTaskStatus(req.params.id, status, req.user.id, req.user.name, req.user.role);
    if (!data) return next(new AppError('Task not found.', 404, 'NOT_FOUND'));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/tasks/:id/comments', async (req, res, next) => {
  try {
    const { comment } = req.body || {};
    if (!comment || typeof comment !== 'string' || !comment.trim()) {
      return next(new AppError('Comment text is required.', 400, 'VALIDATION_ERROR'));
    }
    const data = await techService.addComment(req.params.id, req.user.id, req.user.name, comment, req.user.role);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
