import express from 'express';
import demoService from '../services/demoService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const result = await demoService.getDemos(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticateToken, async (req, res, next) => {
  try {
    const { lead_id, date, time } = req.body || {};
    if (!lead_id || !date || !time) {
      return next(new AppError('lead_id, date, and time are required.', 400, 'VALIDATION_ERROR'));
    }
    const result = await demoService.createDemo(req.user.id, lead_id, date, time, req.user.name);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date, time } = req.body || {};
    const result = await demoService.updateDemo(req.user.id, id, date, time, req.user.name);
    if (!result) return next(new AppError('Demo not found.', 404, 'DEMO_NOT_FOUND'));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/convert', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, plan_value, duration } = req.body || {};
    const result = await demoService.convertDemo(req.user.id, id, status, plan_value, duration, req.user.name);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/feedback', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { feedback } = req.body || {};
    const result = await demoService.updateFeedback(req.user.id, id, feedback, req.user.name);
    if (!result) return next(new AppError('Demo not found.', 404, 'DEMO_NOT_FOUND'));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/plan', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { plan_value, duration } = req.body || {};
    const result = await demoService.updatePlan(req.user.id, id, plan_value, duration, req.user.name);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
