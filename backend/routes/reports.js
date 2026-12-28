import express from 'express';
import authenticateToken from '../middlewares/auth.js';
import reportService from '../services/reportService.js';

const router = express.Router();

router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const data = await reportService.getInternReport(req.user, req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
