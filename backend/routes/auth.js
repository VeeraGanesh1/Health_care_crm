import express from 'express';
import authService from '../services/authService.js';
import authenticateToken from '../middlewares/auth.js';
import { AppError } from '../middlewares/errorHandler.js';

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return next(new AppError('Email and password are required.', 400, 'VALIDATION_ERROR'));
    }

    if (!email.trim() || !password) {
      return next(new AppError('Email and password cannot be empty.', 400, 'VALIDATION_ERROR'));
    }

    const data = await authService.login(email.trim(), password);
    res.json({
      success: true,
      data: {
        message: 'Login successful',
        ...data
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/verify', authenticateToken, async (req, res, next) => {
  try {
    const user = await authService.verifyUser(req.user.id);
    res.json({ success: true, data: { valid: true, user } });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticateToken, async (req, res, next) => {
  try {
    await authService.logout(req.user.id);
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', authenticateToken, async (req, res, next) => {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return next(new AppError('Password must be at least 8 characters and contain letters and numbers.', 400, 'VALIDATION_ERROR'));
    }

    const remaining = await authService.changePassword(req.user.id, newPassword);
    res.json({ success: true, data: { message: 'Password updated successfully', remaining_attempts: remaining } });
  } catch (err) {
    next(err);
  }
});

export default router;
