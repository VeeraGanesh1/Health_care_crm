import express from 'express';
import leadService from '../services/leadService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const result = await leadService.getLeads(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, contact, email, location, city, status, plan_value, duration } = req.body || {};
    const result = await leadService.updateLead(id, { name, contact, email, location, city, status, plan_value, duration });
    if (!result) return next(new AppError('Lead not found.', 404, 'LEAD_NOT_FOUND'));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    await leadService.deleteLead(req.params.id);
    res.json({ success: true, data: { message: 'Lead deleted successfully' } });
  } catch (err) {
    next(err);
  }
});

router.post('/upload', authenticateToken, async (req, res, next) => {
  try {
    const { leads, group, internId } = req.body || {};
    if (!Array.isArray(leads) || leads.length === 0) {
      return next(new AppError('Array of leads required.', 400, 'VALIDATION_ERROR'));
    }

    const result = await leadService.uploadLeads(req.user.id, leads, group, internId);
    res.json({
      success: true,
      data: {
        message: 'Leads uploaded successfully',
        count: result.insertedLeads,
        assignedInterns: result.assignedInterns
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/assign', authenticateToken, async (req, res, next) => {
  try {
    const { group, leadIds } = req.body || {};
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return next(new AppError('Array of leadIds required.', 400, 'VALIDATION_ERROR'));
    }
    const result = await leadService.assignLeads(req.user.id, group, leadIds);
    if (result.error) return next(new AppError(result.error, 400, 'VALIDATION_ERROR'));

    res.json({ success: true, data: { message: 'Leads assigned successfully' } });
  } catch (err) {
    next(err);
  }
});

export default router;
