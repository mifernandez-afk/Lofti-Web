import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { SignatureStatus } from '../lib/signature-adapter.js';
import config from '../lib/config.js';

const router = Router();

const VALID_TRANSITIONS = {
  draft: ['in_review', 'cancelled'],
  in_review: ['draft', 'pending_acceptance', 'cancelled'],
  pending_acceptance: ['in_review', 'pending_signature', 'cancelled'],
  pending_signature: ['in_review', 'signed'],
  signed: ['active'],
  active: ['terminated'],
  terminated: [],
  cancelled: []
};

// Who can trigger each transition (tenant, owner, or either)
const TRANSITION_ROLES = {
  'draft->in_review': 'owner',
  'draft->cancelled': 'either',
  'in_review->draft': 'owner',
  'in_review->pending_acceptance': 'owner',
  'in_review->cancelled': 'either',
  'pending_acceptance->in_review': 'tenant',
  'pending_acceptance->pending_signature': 'tenant',
  'pending_acceptance->cancelled': 'either',
  'pending_signature->in_review': 'either',
  'pending_signature->signed': 'either',
  'signed->active': 'owner',
  'active->terminated': 'either'
};

// List contracts for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const contracts = await prisma.contract.findMany({
      where: { OR: [{ tenantId: userId }, { ownerId: userId }] },
      include: {
        negotiation: { select: { id: true, property: { select: { title: true, address: true, comuna: true } } } },
        tenant: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(contracts);
  } catch (err) {
    console.error('List contracts error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Get single contract
router.get('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const contract = await prisma.contract.findUnique({
      where: { id },
      include: {
        negotiation: { include: { property: true, proposals: { orderBy: { createdAt: 'desc' }, take: 1 } } },
        tenant: { select: { id: true, name: true, email: true } },
        owner: { select: { id: true, name: true, email: true } },
        payments: { orderBy: { createdAt: 'desc' } }
      }
    });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.session.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    res.json(contract);
  } catch (err) {
    console.error('Get contract error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Create contract from agreed negotiation
router.post('/', requireAuth, async (req, res) => {
  const { negotiationId } = req.body;
  if (!negotiationId) return res.status(400).json({ error: 'negotiationId requerido' });

  try {
    const neg = await prisma.negotiation.findUnique({
      where: { id: Number(negotiationId) },
      include: { proposals: { orderBy: { createdAt: 'desc' }, take: 1 } }
    });
    if (!neg) return res.status(404).json({ error: 'Negociación no encontrada' });
    if (neg.status !== 'agreed') return res.status(400).json({ error: 'Negociación debe estar acordada' });

    const userId = req.session.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const existing = await prisma.contract.findFirst({
      where: { negotiationId: neg.id, status: { notIn: ['terminated', 'cancelled'] } }
    });
    if (existing) return res.status(400).json({ error: 'Ya existe un contrato para esta negociación' });

    const terms = neg.proposals[0];
    if (!terms) return res.status(400).json({ error: 'Sin propuesta acordada' });

    const contract = await prisma.contract.create({
      data: {
        negotiationId: neg.id,
        propertyId: neg.propertyId,
        tenantId: neg.tenantId,
        ownerId: neg.ownerId,
        rentClp: terms.rentClp,
        durationMonths: terms.durationMonths,
        startDate: terms.startDate,
        depositMonths: terms.depositMonths,
        commonExpenses: terms.commonExpenses,
        pets: terms.pets,
        specialTerms: terms.specialTerms,
        status: 'draft'
      }
    });
    res.status(201).json(contract);
  } catch (err) {
    console.error('Create contract error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Update contract (creates new version)
router.put('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const contract = await prisma.contract.findUnique({ where: { id } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.session.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    if (contract.status !== 'draft' && contract.status !== 'in_review') {
      return res.status(400).json({ error: 'Solo contratos en borrador o revisión pueden ser modificados' });
    }

    const allowedFields = ['rentClp', 'durationMonths', 'startDate', 'depositMonths', 'commonExpenses', 'pets', 'specialTerms'];
    const data = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) data[key] = req.body[key];
    }
    data.version = contract.version + 1;

    const [updated] = await prisma.$transaction([
      prisma.contract.update({ where: { id }, data }),
      prisma.contractVersion.create({
        data: {
          contractId: contract.id,
          version: contract.version,
          changedBy: userId,
          rentClp: contract.rentClp,
          durationMonths: contract.durationMonths,
          startDate: contract.startDate,
          depositMonths: contract.depositMonths,
          commonExpenses: contract.commonExpenses,
          pets: contract.pets,
          specialTerms: contract.specialTerms,
          status: contract.status
        }
      })
    ]);
    res.json(updated);
  } catch (err) {
    console.error('Update contract error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Transition contract status (state machine enforced)
router.patch('/:id/status', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  const { status: newStatus } = req.body;
  if (!newStatus) return res.status(400).json({ error: 'status requerido' });

  try {
    const contract = await prisma.contract.findUnique({ where: { id } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.session.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const allowed = VALID_TRANSITIONS[contract.status] || [];
    if (!allowed.includes(newStatus)) {
      return res.status(400).json({
        error: 'Transición no permitida',
        current: contract.status,
        allowed: allowed
      });
    }

    // Role-based transition guard
    const transKey = contract.status + '->' + newStatus;
    const requiredRole = TRANSITION_ROLES[transKey];
    if (requiredRole && requiredRole !== 'either') {
      var isOwner = contract.ownerId === userId;
      var isTenant = contract.tenantId === userId;
      if (requiredRole === 'owner' && !isOwner) {
        return res.status(403).json({ error: 'Solo el propietario puede realizar esta transición' });
      }
      if (requiredRole === 'tenant' && !isTenant) {
        return res.status(403).json({ error: 'Solo el arrendatario puede realizar esta transición' });
      }
    }

    if (newStatus === 'pending_signature' && !config.features.ELECTRONIC_SIGNATURE_ENABLED) {
      return res.status(400).json({
        error: 'Firma electrónica no disponible',
        signatureProvider: SignatureStatus,
        message: 'Proveedor de firma electrónica pendiente de integración (Ley 19.799)'
      });
    }

    const updated = await prisma.contract.update({
      where: { id },
      data: { status: newStatus }
    });
    res.json(updated);
  } catch (err) {
    console.error('Contract status transition error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Version history
router.get('/:id/versions', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const contract = await prisma.contract.findUnique({ where: { id }, select: { tenantId: true, ownerId: true } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.session.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const versions = await prisma.contractVersion.findMany({
      where: { contractId: id },
      orderBy: { version: 'desc' }
    });
    res.json(versions);
  } catch (err) {
    console.error('Contract versions error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Signature status check
router.get('/:id/signature-status', requireAuth, async (req, res) => {
  res.json({
    signatureProvider: SignatureStatus,
    message: 'Firma electrónica pendiente de integración con proveedor certificado (Ley 19.799)'
  });
});

export default router;
