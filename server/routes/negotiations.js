import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// List negotiations for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const negotiations = await prisma.negotiation.findMany({
      where: { OR: [{ tenantId: userId }, { ownerId: userId }] },
      include: {
        property: { select: { id: true, title: true, address: true, comuna: true, price: true } },
        proposals: { orderBy: { createdAt: 'desc' }, take: 1 },
        tenant: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(negotiations);
  } catch (err) {
    console.error('List negotiations error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Get single negotiation with all proposals
router.get('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const neg = await prisma.negotiation.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true, address: true, comuna: true, price: true } },
        proposals: { orderBy: { createdAt: 'asc' } },
        tenant: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
        contracts: { select: { id: true, status: true, version: true } }
      }
    });
    if (!neg) return res.status(404).json({ error: 'Negociación no encontrada' });

    const userId = req.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    res.json(neg);
  } catch (err) {
    console.error('Get negotiation error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Create negotiation from accepted application
router.post('/', requireAuth, async (req, res) => {
  const { applicationId, rentClp, durationMonths, startDate, depositMonths, commonExpenses, pets, specialTerms } = req.body;
  if (!applicationId || !rentClp || !durationMonths || !startDate) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  const appId = Number(applicationId);
  if (!Number.isFinite(appId)) return res.status(400).json({ error: 'applicationId inválido' });
  if (!Number.isSafeInteger(rentClp) || rentClp <= 0) {
    return res.status(400).json({ error: 'Renta inválida' });
  }
  if (!Number.isFinite(Number(durationMonths)) || Number(durationMonths) < 1 || Number(durationMonths) > 60) {
    return res.status(400).json({ error: 'Duración inválida (1-60 meses)' });
  }
  if (specialTerms !== undefined && specialTerms !== null && typeof specialTerms === 'string' && specialTerms.length > 5000) {
    return res.status(400).json({ error: 'Términos especiales exceden largo máximo' });
  }

  try {
    const app = await prisma.application.findUnique({
      where: { id: appId },
      include: { property: { select: { id: true, ownerId: true } } }
    });
    if (!app) return res.status(404).json({ error: 'Postulación no encontrada' });
    if (app.status !== 'accepted') return res.status(400).json({ error: 'Postulación debe estar aceptada' });

    const userId = req.userId;
    if (app.property.ownerId !== userId && app.tenantId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const neg = await prisma.negotiation.create({
      data: {
        applicationId: app.id,
        propertyId: app.property.id,
        tenantId: app.tenantId,
        ownerId: app.property.ownerId,
        proposals: {
          create: {
            proposedBy: userId,
            rentClp,
            durationMonths,
            startDate,
            depositMonths: depositMonths || 1,
            commonExpenses: commonExpenses || 'inquilino',
            pets: pets || 'no_permitidas',
            specialTerms: specialTerms || null
          }
        }
      },
      include: { proposals: true }
    });
    res.status(201).json(neg);
  } catch (err) {
    console.error('Create negotiation error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Add proposal (counteroffer)
router.post('/:id/proposals', requireAuth, async (req, res) => {
  const negId = Number(req.params.id);
  if (!Number.isFinite(negId)) return res.status(400).json({ error: 'ID inválido' });

  const { rentClp, durationMonths, startDate, depositMonths, commonExpenses, pets, specialTerms } = req.body;
  if (!rentClp || !durationMonths || !startDate) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  if (!Number.isSafeInteger(rentClp) || rentClp <= 0) return res.status(400).json({ error: 'Renta inválida' });
  if (!Number.isFinite(Number(durationMonths)) || Number(durationMonths) < 1 || Number(durationMonths) > 60) return res.status(400).json({ error: 'Duración inválida' });
  if (specialTerms && typeof specialTerms === 'string' && specialTerms.length > 5000) return res.status(400).json({ error: 'Términos exceden largo máximo' });

  try {
    const neg = await prisma.negotiation.findUnique({ where: { id: negId } });
    if (!neg) return res.status(404).json({ error: 'Negociación no encontrada' });
    if (neg.status !== 'active') return res.status(400).json({ error: 'Negociación no activa' });

    const userId = req.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const proposal = await prisma.negotiationProposal.create({
      data: {
        negotiationId: negId,
        proposedBy: userId,
        rentClp,
        durationMonths,
        startDate,
        depositMonths: depositMonths || 1,
        commonExpenses: commonExpenses || 'inquilino',
        pets: pets || 'no_permitidas',
        specialTerms: specialTerms || null
      }
    });

    await prisma.negotiation.update({
      where: { id: negId },
      data: { round: { increment: 1 } }
    });

    res.status(201).json(proposal);
  } catch (err) {
    console.error('Add proposal error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Accept latest proposal — moves negotiation to "agreed"
router.post('/:id/accept', requireAuth, async (req, res) => {
  const negId = Number(req.params.id);
  if (!Number.isFinite(negId)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const neg = await prisma.negotiation.findUnique({
      where: { id: negId },
      include: { proposals: { orderBy: { createdAt: 'desc' }, take: 1 } }
    });
    if (!neg) return res.status(404).json({ error: 'Negociación no encontrada' });
    if (neg.status !== 'active') return res.status(400).json({ error: 'Negociación no activa' });

    const userId = req.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const lastProposal = neg.proposals[0];
    if (!lastProposal) return res.status(400).json({ error: 'Sin propuestas' });
    if (lastProposal.proposedBy === userId) {
      return res.status(400).json({ error: 'No puedes aceptar tu propia propuesta' });
    }

    await prisma.$transaction([
      prisma.negotiationProposal.update({
        where: { id: lastProposal.id },
        data: { status: 'accepted' }
      }),
      prisma.negotiation.update({
        where: { id: negId },
        data: { status: 'agreed' }
      })
    ]);

    res.json({ status: 'agreed', proposalId: lastProposal.id });
  } catch (err) {
    console.error('Accept proposal error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Reject negotiation
router.post('/:id/reject', requireAuth, async (req, res) => {
  const negId = Number(req.params.id);
  if (!Number.isFinite(negId)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const neg = await prisma.negotiation.findUnique({ where: { id: negId } });
    if (!neg) return res.status(404).json({ error: 'Negociación no encontrada' });
    if (neg.status !== 'active') {
      return res.status(400).json({ error: 'Solo negociaciones activas pueden ser rechazadas' });
    }

    const userId = req.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    await prisma.negotiation.update({
      where: { id: negId },
      data: { status: 'rejected' }
    });
    res.json({ status: 'rejected' });
  } catch (err) {
    console.error('Reject negotiation error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
