import express from 'express';
import { updatePaymentSchema } from './function.js';
import {
  getPaymentSettings,
  getPublicPaymentInfo,
  updatePaymentSettings,
} from '../../service/payment_service.js';
import { authMiddleware, adminMiddleware } from '../../middleware/authMiddleware.js';
import { logSuccess } from '../../service/logger_service.js';

const router = express.Router();

// ─── GET /api/payment/public — بدون احراز هویت ───
router.get('/public', async (req, res) => {
  try {
    const info = await getPublicPaymentInfo();
    res.json({ success: true, ...info });
  } catch (error) {
    console.error('Public payment info error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت اطلاعات پرداخت' });
  }
});

// ─── از اینجا به بعد فقط مدیر ───
router.use(authMiddleware);
router.use(adminMiddleware);

// ─── GET /api/payment ───
router.get('/', async (req, res) => {
  try {
    const settings = await getPaymentSettings();
    res.json({ success: true, settings });
  } catch (error) {
    console.error('Get payment settings error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت تنظیمات پرداخت' });
  }
});

// ─── PUT /api/payment ───
router.put('/', async (req, res) => {
  try {
    const parsed = updatePaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'اطلاعات واردشده نامعتبر است',
      });
    }
    const settings = await updatePaymentSettings(parsed.data);
    await logSuccess({
      module: 'payment',
      action: 'update_settings',
      userId: req.user._id,
      userName: `${req.user.firstName} ${req.user.lastName}`,
      message: 'تنظیمات پرداخت (کارت‌ها، شبکه اجتماعی، قیمت پلن‌ها) به‌روزرسانی شد.',
      ip: req.ip,
    });
    res.json({ success: true, message: 'تنظیمات پرداخت ذخیره شد.', settings });
  } catch (error) {
    console.error('Update payment settings error:', error);
    res.status(500).json({ success: false, message: 'خطا در ذخیره تنظیمات پرداخت' });
  }
});

export default router;