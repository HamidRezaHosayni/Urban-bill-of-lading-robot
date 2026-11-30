import express from 'express';
import { driverSchema, updateDriverSchema } from './function.js';
import {
  createDriver,
  findDriverByNationalCode,
  getDriversByUser,
  getDriverByIdSafe,
  updateDriver,
  deleteDriver,
} from '../../service/driver_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─────────── POST /api/driver ───────────
// ثبت راننده جدید
router.post('/', authMiddleware, async (req, res) => {
  try {
    const validation = driverSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'اطلاعات واردشده نامعتبر است',
        errors: validation.error.errors,
      });
    }

    const data = validation.data;

    const existing = await findDriverByNationalCode(data.nationalCode);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'راننده‌ای با این کد ملی قبلاً ثبت شده است.',
      });
    }

    const newDriver = await createDriver(data, req.user._id);

    res.status(201).json({
      success: true,
      message: 'راننده با موفقیت ثبت شد.',
      driver: {
        _id: newDriver._id,
        nationalCode: newDriver.nationalCode,
        botStatus: newDriver.botStatus,
        createdAt: newDriver.createdAt,
      },
    });
  } catch (error) {
    console.error('Create Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/driver ───────────
// لیست تمام رانندگان کاربر لاگین‌شده
router.get('/', authMiddleware, async (req, res) => {
  try {
    const drivers = await getDriversByUser(req.user._id);
    res.json({ success: true, drivers });
  } catch (error) {
    console.error('Get Drivers Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/driver/:id ───────────
// دریافت جزئیات یک راننده (بدون پسورد)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const driver = await getDriverByIdSafe(req.params.id, req.user._id);
    if (!driver) {
      return res.status(404).json({
        success: false,
        message: 'راننده یافت نشد.',
      });
    }
    res.json({ success: true, driver });
  } catch (error) {
    console.error('Get Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── PUT /api/driver/:id ───────────
// به‌روزرسانی اطلاعات راننده
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const validation = updateDriverSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'اطلاعات واردشده نامعتبر است',
        errors: validation.error.errors,
      });
    }

    const updated = await updateDriver(
      req.params.id,
      req.user._id,
      validation.data
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'راننده یافت نشد.',
      });
    }

    res.json({
      success: true,
      message: 'اطلاعات راننده به‌روزرسانی شد.',
      driver: updated,
    });
  } catch (error) {
    console.error('Update Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── DELETE /api/driver/:id ───────────
// حذف راننده
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const deleted = await deleteDriver(req.params.id, req.user._id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'راننده یافت نشد.',
      });
    }
    res.json({
      success: true,
      message: 'راننده با موفقیت حذف شد.',
    });
  } catch (error) {
    console.error('Delete Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;