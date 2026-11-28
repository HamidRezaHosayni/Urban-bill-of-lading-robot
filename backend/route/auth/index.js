import express from 'express';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// دریافت اطلاعات کاربر لاگین‌شده (با استفاده از کوکی JWT)
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    
    res.json({
      success: true,
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        subscription: user.subscription,
        subscriptionPeriod: user.subscriptionPeriod,
        isActive: user.isActive,
      }
    });
  } catch (error) {
    console.error('Get Me Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;