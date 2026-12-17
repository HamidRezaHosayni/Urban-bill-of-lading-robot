import express from 'express';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─── GET /api/auth/me ───
router.get('/me', authMiddleware, async (req, res) => {
  res.json({ success: true, user: req.user });
});

// ─── POST /api/auth/logout ───
router.post('/logout', (req, res) => {
  res.clearCookie('auth_token', { path: '/' });
  res.json({ success: true, message: 'با موفقیت خارج شدید.' });
});

export default router;