import express from 'express';
import { activateSchema, objectIdSchema } from './function.js';
import { activateSubscription, listSubscribers, getUserSubscriptionDetail } from '../../service/subscription_service.js';
import { authMiddleware, adminMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();
router.use(authMiddleware);
router.use(adminMiddleware);

// ─── POST /api/subscription/activate ───
router.post('/activate', async (req, res) => {
  try {
    const parsed = activateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message });
    }
    const result = await activateSubscription({ admin: req.user, ...parsed.data });
    if (!result.ok) return res.status(result.status).json({ success: false, message: result.message });
    res.json({
      success: true,
      message: `اشتراک «${result.record.planTitle}» برای ${result.user.username} فعال شد.`,
      record: result.record,
    });
  } catch (error) {
    console.error('Activate subscription error:', error);
    res.status(500).json({ success: false, message: 'خطا در فعال‌سازی اشتراک' });
  }
});

// ─── GET /api/subscription/subscribers ───
router.get('/subscribers', async (req, res) => {
  try {
    res.json({ success: true, subscribers: await listSubscribers() });
  } catch (error) {
    console.error('Subscribers error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت لیست مشترکین' });
  }
});

// ─── GET /api/subscription/user/:id ───
router.get('/user/:id', async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است' });
    const detail = await getUserSubscriptionDetail(idCheck.data);
    if (!detail) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    res.json({ success: true, ...detail });
  } catch (error) {
    console.error('Subscription detail error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت جزئیات اشتراک' });
  }
});

export default router;