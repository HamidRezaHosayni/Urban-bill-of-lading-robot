import express from 'express';
import { updateUserSchema, userStatusSchema } from './function.js';
import {
  getAllUsers,
  updateUserById,
  deleteUserById,
  updateUserStatus,
  getUserStats,
  findUserById,
} from '../../service/userService.js';
import { logSuccess, logError } from '../../service/logger_service.js';
import { authMiddleware, adminMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

router.use(authMiddleware);
router.use(adminMiddleware);

// ===== GET /api/users/stats =====
router.get('/stats', async (req, res) => {
  try {
    const stats = await getUserStats();
    res.status(200).json({ success: true, data: stats });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت آمار', error: error.message });
  }
});

// ===== GET /api/users =====
router.get('/', async (req, res) => {
  try {
    const users = await getAllUsers();
    res.status(200).json({ success: true, data: users, count: users.length });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت لیست کاربران', error: error.message });
  }
});

// ===== GET /api/users/:id =====
router.get('/:id', async (req, res) => {
  try {
    const user = await findUserById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    const { password, ...userWithoutPassword } = user.toObject();
    res.status(200).json({ success: true, data: userWithoutPassword });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== PUT /api/users/:id =====
router.put('/:id', async (req, res) => {
  try {
    const validation = updateUserSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: 'داده‌های ورودی نامعتبر است', errors: validation.error.errors });
    }

    const updateData = { ...validation.data };
    if (req.params.id === req.user._id.toString()) {
      delete updateData.role;
      delete updateData.isActive;
    }

    const updatedUser = await updateUserById(req.params.id, updateData);
    if (!updatedUser) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });

    res.status(200).json({ success: true, message: 'اطلاعات کاربر با موفقیت به‌روزرسانی شد', data: updatedUser });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== PUT /api/users/:id/status =====
router.put('/:id/status', async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'نمی‌توانید وضعیت حساب خود را تغییر دهید' });
    }

    const validation = userStatusSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ success: false, message: 'داده‌های ورودی نامعتبر است', errors: validation.error.errors });
    }

    const updatedUser = await updateUserStatus(req.params.id, validation.data.isActive);
    if (!updatedUser) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });

    await logSuccess({
      module: 'users',
      action: 'toggle_status',
      userId: req.user._id,
      userName: `${req.user.firstName} ${req.user.lastName}`,
      message: `وضعیت کاربر ${req.params.id} به ${validation.data.isActive ? 'فعال' : 'غیرفعال'} تغییر کرد.`,
      ip: req.ip,
      meta: { targetUserId: req.params.id },
    });

    res.status(200).json({ success: true, message: `کاربر ${validation.data.isActive ? 'فعال' : 'غیرفعال'} شد`, data: updatedUser });
  } catch (error) {
    console.error('Error updating status:', error);
    await logError({
      module: 'users',
      action: 'toggle_status_error',
      userId: req.user?._id,
      userName: req.user ? `${req.user.firstName} ${req.user.lastName}` : null,
      message: `تلاش ناموفق برای تغییر وضعیت کاربر با شناسه ${req.params.id}: ${error.message}`,
      ip: req.ip,
    });
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== DELETE /api/users/:id =====
router.delete('/:id', async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'نمی‌توانید حساب خود را حذف کنید' });
    }
    const deletedUser = await deleteUserById(req.params.id);
    if (!deletedUser) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    res.status(200).json({ success: true, message: 'کاربر با موفقیت حذف شد' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;