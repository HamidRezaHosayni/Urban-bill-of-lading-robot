import express from 'express';
import { objectIdSchema, createGroupSchema, assignSchema } from './function.js';
import {
  getGroupsByUser, createGroup, getGroupById, deleteGroup,
  assignDriversToGroup, unassignDrivers,
} from '../../service/driver_group_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─────────── GET /api/driver-group ───────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    const groups = await getGroupsByUser(req.user._id);
    res.json({ success: true, groups });
  } catch (error) {
    console.error('Groups List Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver-group ───────────
router.post('/', authMiddleware, async (req, res) => {
  try {
    const parsed = createGroupSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message });
    }
    try {
      const group = await createGroup(req.user._id, parsed.data.name);
      res.status(201).json({ success: true, message: `گروه «${group.name}» ساخته شد.`, group });
    } catch (e) {
      if (e?.code === 11000) {
        return res.status(409).json({ success: false, message: 'گروهی با این نام از قبل وجود دارد.' });
      }
      throw e;
    }
  } catch (error) {
    console.error('Create Group Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver-group/:id/assign ───────────
router.post('/:id/assign', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    const parsed = assignSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message });

    const group = await getGroupById(idCheck.data, req.user._id);
    if (!group) return res.status(404).json({ success: false, message: 'گروه یافت نشد.' });

    const { assigned, conflicts } = await assignDriversToGroup(group._id, req.user._id, parsed.data.driverIds);

    res.json({
      success: true,
      assigned,
      conflicts,
      groupName: group.name,
      message: assigned > 0 ? `${assigned} راننده به گروه «${group.name}» اضافه شد.` : 'هیچ راننده‌ای اضافه نشد.',
    });
  } catch (error) {
    console.error('Assign Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver-group/:id/unassign ───────────
router.post('/:id/unassign', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    const parsed = assignSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message });

    const group = await getGroupById(idCheck.data, req.user._id);
    if (!group) return res.status(404).json({ success: false, message: 'گروه یافت نشد.' });

    const removed = await unassignDrivers(group._id, req.user._id, parsed.data.driverIds);
    res.json({ success: true, removed, message: `${removed} راننده از گروه «${group.name}» خارج شد.` });
  } catch (error) {
    console.error('Unassign Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── DELETE /api/driver-group/:id ───────────
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    const group = await deleteGroup(idCheck.data, req.user._id);
    if (!group) return res.status(404).json({ success: false, message: 'گروه یافت نشد.' });

    res.json({ success: true, message: `گروه «${group.name}» حذف شد و راننده‌های آن بدون گروه شدند.` });
  } catch (error) {
    console.error('Delete Group Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;