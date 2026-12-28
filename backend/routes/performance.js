import express from 'express';
import performanceService from '../services/performanceService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const result = await performanceService.getPerformance();
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
