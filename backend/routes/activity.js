import express from 'express';
import activityService from '../services/activityService.js';
import authenticateToken from '../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const result = await activityService.getActivities();
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
