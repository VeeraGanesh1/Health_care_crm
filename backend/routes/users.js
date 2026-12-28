import express from 'express';
import userService from '../services/userService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const result = await userService.getUsers(req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const body = req.body || {};
    if (!body.name || !body.email || !body.password) {
      return next(new AppError('Name, email, and password are required.', 400, 'VALIDATION_ERROR'));
    }
    const result = await userService.createUser(body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/group', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const { group_name, job_type } = req.body || {};
    const result = await userService.updateGroup(req.params.id, group_name, job_type);
    if (!result) return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/profile', authenticateToken, async (req, res, next) => {
  const { id } = req.params;
  const { name, gender } = req.body || {};
  if (req.user.id !== parseInt(id, 10) && req.user.role !== 'admin') {
    return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  }
  try {
    const result = await userService.updateProfile(id, name, gender);
    if (!result) return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.put('/:id/deactivate', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    await userService.deactivateUser(req.user.id, req.params.id);
    res.json({ success: true, data: { message: 'User deactivated successfully' } });
  } catch (err) {
    next(err);
  }
});

router.put('/reset-password/:id', authenticateToken, async (req, res, next) => {
  if (req.user.role !== 'admin') return next(new AppError('Forbidden', 403, 'FORBIDDEN'));
  try {
    const { newPassword } = req.body || {};
    const response = await userService.resetPassword(req.user.id, req.params.id, newPassword);
    const data = { message: 'Password reset successful' };
    if (response.tempPassword) data.tempPassword = response.tempPassword;
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
