import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/notifications — my notifications
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    res.json(notifications);
  } catch (err) {
    console.error('List notifications error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/notifications/unread-count — count of unread notifications
router.get('/unread-count', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const count = await prisma.notification.count({
      where: { userId, read: false }
    });
    res.json({ count });
  } catch (err) {
    console.error('Unread count error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// PUT /api/notifications/:id/read — mark one as read
router.put('/:id/read', requireAuth, async (req, res) => {
  try {
    const notifId = Number(req.params.id);
    if (!Number.isFinite(notifId)) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    const notif = await prisma.notification.findUnique({ where: { id: notifId } });
    if (!notif) return res.status(404).json({ error: 'Notificación no encontrada' });
    if (notif.userId !== req.session.userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const updated = await prisma.notification.update({
      where: { id: notifId },
      data: { read: true }
    });
    res.json(updated);
  } catch (err) {
    console.error('Mark read error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// PUT /api/notifications/read-all — mark all as read
router.put('/read-all', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true }
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Mark all read error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
