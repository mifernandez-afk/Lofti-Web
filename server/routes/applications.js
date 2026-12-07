import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireApplicationAccess, requirePropertyOwner } from '../middleware/resource.js';

const router = Router();

// POST /api/applications — tenant applies to a property
router.post('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    if (!req.userRoles.includes('arrendatario')) {
      return res.status(403).json({ error: 'Solo arrendatarios pueden postular' });
    }

    const { propertyId, message } = req.body;
    const propId = Number(propertyId);
    if (!Number.isFinite(propId)) {
      return res.status(400).json({ error: 'ID de propiedad requerido' });
    }

    const property = await prisma.property.findUnique({
      where: { id: propId },
      select: { id: true, ownerId: true, available: true }
    });
    if (!property) return res.status(404).json({ error: 'Propiedad no encontrada' });
    if (!property.available) return res.status(400).json({ error: 'Propiedad no disponible' });
    if (property.ownerId === userId) return res.status(400).json({ error: 'No puedes postular a tu propia propiedad' });

    const existing = await prisma.application.findUnique({
      where: { tenantId_propertyId: { tenantId: userId, propertyId: propId } }
    });
    if (existing) return res.status(409).json({ error: 'Ya postulaste a esta propiedad' });

    const application = await prisma.application.create({
      data: {
        tenantId: userId,
        propertyId: propId,
        message: message ? String(message).slice(0, 500) : null
      }
    });

    // Notify property owner
    await prisma.notification.create({
      data: {
        userId: property.ownerId,
        type: 'application',
        title: 'Nueva postulación',
        body: 'Un arrendatario postuló a tu propiedad.'
      }
    });

    res.status(201).json(application);
  } catch (err) {
    console.error('Create application error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/applications — my applications (tenant sees own, owner sees for their properties)
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;

    let applications;
    if (req.userRoles.includes('dueño')) {
      applications = await prisma.application.findMany({
        where: { property: { ownerId: userId } },
        include: {
          tenant: { select: { id: true, name: true, email: true } },
          property: { select: { id: true, title: true, address: true, comuna: true } }
        },
        orderBy: { createdAt: 'desc' }
      });
    } else {
      applications = await prisma.application.findMany({
        where: { tenantId: userId },
        include: {
          property: { select: { id: true, title: true, address: true, comuna: true, price: true } }
        },
        orderBy: { createdAt: 'desc' }
      });
    }

    res.json(applications);
  } catch (err) {
    console.error('List applications error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/properties/:id/applications — applications for a specific property (owner only)
router.get('/property/:id', requireAuth, requirePropertyOwner, async (req, res) => {
  try {
    const propertyId = Number(req.params.id);
    const applications = await prisma.application.findMany({
      where: { propertyId },
      include: {
        tenant: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(applications);
  } catch (err) {
    console.error('Property applications error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// PUT /api/applications/:id — update status
router.put('/:id', requireAuth, requireApplicationAccess, async (req, res) => {
  try {
    const applicationId = Number(req.params.id);
    const { status } = req.body;
    const validStatuses = ['pending', 'accepted', 'rejected', 'withdrawn'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    // Tenant can only withdraw; owner can accept/reject
    if (req.applicationRole === 'tenant' && status !== 'withdrawn') {
      return res.status(403).json({ error: 'Solo puedes retirar tu postulación' });
    }
    if (req.applicationRole === 'owner' && status === 'withdrawn') {
      return res.status(403).json({ error: 'Solo el arrendatario puede retirar' });
    }

    // Status precondition: only valid transitions from current state
    var current = await prisma.application.findUnique({ where: { id: applicationId }, select: { status: true } });
    if (!current) return res.status(404).json({ error: 'Postulación no encontrada' });

    var VALID_TRANSITIONS = {
      pending: ['accepted', 'rejected', 'withdrawn'],
      accepted: ['withdrawn'],
      rejected: [],
      withdrawn: []
    };
    var allowed = VALID_TRANSITIONS[current.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Transición no permitida desde estado ' + current.status });
    }

    const application = await prisma.application.update({
      where: { id: applicationId },
      data: { status }
    });

    // Notify the other party
    const full = await prisma.application.findUnique({
      where: { id: applicationId },
      select: { tenantId: true, property: { select: { ownerId: true } } }
    });
    const notifyUserId = req.applicationRole === 'tenant' ? full.property.ownerId : full.tenantId;
    const statusLabels = { accepted: 'aceptada', rejected: 'rechazada', withdrawn: 'retirada' };
    if (statusLabels[status]) {
      await prisma.notification.create({
        data: {
          userId: notifyUserId,
          type: 'application',
          title: 'Postulación ' + statusLabels[status],
          body: 'El estado de una postulación cambió a ' + statusLabels[status] + '.'
        }
      });
    }

    res.json(application);
  } catch (err) {
    console.error('Update application error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
