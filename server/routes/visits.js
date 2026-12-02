import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// POST /api/visits — owner proposes a visit (linked to an accepted application)
router.post('/', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { applicationId, date, notes } = req.body;
    const appId = Number(applicationId);
    if (!Number.isFinite(appId)) {
      return res.status(400).json({ error: 'ID de postulación requerido' });
    }

    const application = await prisma.application.findUnique({
      where: { id: appId },
      select: { tenantId: true, propertyId: true, status: true, property: { select: { ownerId: true } } }
    });
    if (!application) return res.status(404).json({ error: 'Postulación no encontrada' });
    if (application.property.ownerId !== userId) {
      return res.status(403).json({ error: 'Solo el propietario puede proponer visitas' });
    }
    if (application.status !== 'accepted') {
      return res.status(400).json({ error: 'La postulación debe estar aceptada' });
    }

    const visitDate = date ? new Date(date) : null;
    if (date && isNaN(visitDate)) {
      return res.status(400).json({ error: 'Fecha inválida' });
    }

    const visit = await prisma.visit.create({
      data: {
        tenantId: application.tenantId,
        propertyId: application.propertyId,
        date: visitDate,
        notes: notes ? String(notes).slice(0, 500) : null,
        status: 'requested'
      }
    });

    await prisma.notification.create({
      data: {
        userId: application.tenantId,
        type: 'visit',
        title: 'Visita propuesta',
        body: 'El propietario te propuso una visita.' + (visitDate ? ' Fecha: ' + visitDate.toLocaleDateString('es-CL') : '')
      }
    });

    res.status(201).json(visit);
  } catch (err) {
    console.error('Create visit error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/visits — my visits
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user) return res.status(401).json({ error: 'Usuario no encontrado' });

    let where;
    if (user.role === 'dueño') {
      where = { property: { ownerId: userId } };
    } else {
      where = { tenantId: userId };
    }

    const visits = await prisma.visit.findMany({
      where,
      include: {
        property: { select: { id: true, title: true, address: true, comuna: true } },
        tenant: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(visits);
  } catch (err) {
    console.error('List visits error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// PUT /api/visits/:id — update visit status
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const visitId = Number(req.params.id);
    if (!Number.isFinite(visitId)) {
      return res.status(400).json({ error: 'ID de visita inválido' });
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      select: { tenantId: true, property: { select: { ownerId: true } } }
    });
    if (!visit) return res.status(404).json({ error: 'Visita no encontrada' });

    const userId = req.session.userId;
    if (visit.tenantId !== userId && visit.property.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado para esta visita' });
    }

    const { status, date, notes } = req.body;
    const validStatuses = ['requested', 'confirmed', 'completed', 'cancelled'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const data = {};
    if (status) data.status = status;
    if (date !== undefined) {
      const d = date ? new Date(date) : null;
      if (date && isNaN(d)) return res.status(400).json({ error: 'Fecha inválida' });
      data.date = d;
    }
    if (notes !== undefined) data.notes = notes ? String(notes).slice(0, 500) : null;

    const updated = await prisma.visit.update({ where: { id: visitId }, data });

    // Notify the other party
    const notifyUserId = visit.tenantId === userId ? visit.property.ownerId : visit.tenantId;
    const statusLabels = { confirmed: 'confirmada', completed: 'completada', cancelled: 'cancelada' };
    if (status && statusLabels[status]) {
      await prisma.notification.create({
        data: {
          userId: notifyUserId,
          type: 'visit',
          title: 'Visita ' + statusLabels[status],
          body: 'El estado de una visita cambió a ' + statusLabels[status] + '.'
        }
      });
    }

    res.json(updated);
  } catch (err) {
    console.error('Update visit error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
