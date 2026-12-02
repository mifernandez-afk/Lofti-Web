import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { VentiStatus, createPayment } from '../lib/venti-adapter.js';

const router = Router();

// List payments for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { contractId, status, year, page = 1, pageSize = 20 } = req.query;
    const safePage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));

    const where = { contract: { OR: [{ tenantId: userId }, { ownerId: userId }] } };
    if (contractId) {
      const cid = Number(contractId);
      if (!Number.isFinite(cid)) return res.status(400).json({ error: 'contractId inválido' });
      where.contractId = cid;
    }
    if (status) where.status = status;
    if (year) {
      const y = Number(year);
      if (!Number.isFinite(y)) return res.status(400).json({ error: 'Año inválido' });
      where.periodYear = y;
    }

    const skip = (safePage - 1) * safePageSize;
    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          contract: {
            select: {
              id: true,
              negotiation: { select: { property: { select: { title: true, address: true } } } }
            }
          }
        },
        orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }],
        skip,
        take: safePageSize
      }),
      prisma.payment.count({ where })
    ]);

    res.json({
      items: payments,
      total,
      page: safePage,
      pageSize: safePageSize,
      pages: Math.ceil(total / safePageSize)
    });
  } catch (err) {
    console.error('List payments error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Get single payment
router.get('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        contract: {
          include: {
            tenant: { select: { id: true, name: true } },
            owner: { select: { id: true, name: true } },
            negotiation: { select: { property: { select: { title: true, address: true } } } }
          }
        }
      }
    });
    if (!payment) return res.status(404).json({ error: 'Pago no encontrado' });

    const userId = req.session.userId;
    if (payment.contract.tenantId !== userId && payment.contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    res.json(payment);
  } catch (err) {
    console.error('Get payment error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Initiate payment — §87: Venti NOT_CONFIGURED means payment stays pending
router.post('/', requireAuth, async (req, res) => {
  const { contractId, periodMonth, periodYear, paymentMethod, idempotencyKey } = req.body;

  if (!contractId || !periodMonth || !periodYear || !idempotencyKey) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  if (!paymentMethod || (paymentMethod !== 'debit' && paymentMethod !== 'credit')) {
    return res.status(400).json({ error: 'Método de pago inválido (debit o credit)' });
  }
  const pm = Number(periodMonth);
  const py = Number(periodYear);
  if (!Number.isFinite(pm) || pm < 1 || pm > 12) return res.status(400).json({ error: 'Mes inválido (1-12)' });
  if (!Number.isFinite(py) || py < 2020 || py > 2100) return res.status(400).json({ error: 'Año inválido' });
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length > 128) return res.status(400).json({ error: 'idempotencyKey inválido' });

  try {
    // §89: Idempotency — check for existing payment with same key
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existing) return res.json(existing);

    const contract = await prisma.contract.findUnique({ where: { id: Number(contractId) } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.session.userId;
    if (contract.tenantId !== userId) {
      return res.status(403).json({ error: 'Solo el arrendatario puede iniciar pagos' });
    }
    if (contract.status !== 'active' && contract.status !== 'signed') {
      return res.status(400).json({ error: 'Contrato debe estar activo para pagos' });
    }

    // §89: Duplicate period check
    const dupPeriod = await prisma.payment.findFirst({
      where: {
        contractId: contract.id,
        periodMonth: Number(periodMonth),
        periodYear: Number(periodYear),
        status: { in: ['completed', 'processing'] }
      }
    });
    if (dupPeriod) {
      return res.status(400).json({ error: 'Ya existe un pago para este periodo' });
    }

    // §86: Use quoteMonthly logic for fee calculation
    var rate = paymentMethod === 'debit' ? 0.013 : 0.016;
    var ventiFeeClp = Math.round(contract.rentClp * rate * 1.19);
    var tenantFeeClp = 10000;
    var ownerFeeClp = 10000;
    var totalClp = contract.rentClp + tenantFeeClp;

    var paymentData = {
      contractId: contract.id,
      tenantId: contract.tenantId,
      ownerId: contract.ownerId,
      periodMonth: Number(periodMonth),
      periodYear: Number(periodYear),
      rentClp: contract.rentClp,
      tenantFeeClp: tenantFeeClp,
      ownerFeeClp: ownerFeeClp,
      ventiFeeClp: ventiFeeClp,
      totalClp: totalClp,
      paymentMethod: paymentMethod,
      idempotencyKey: idempotencyKey,
      status: 'pending'
    };

    // §87: Venti NOT_CONFIGURED — payment created but stays pending
    if (VentiStatus === 'NOT_CONFIGURED') {
      var payment = await prisma.payment.create({ data: paymentData });
      return res.status(201).json({
        ...payment,
        gatewayStatus: 'NOT_CONFIGURED',
        message: 'Pago registrado como pendiente. Pasarela de pago (Venti) pendiente de integración.'
      });
    }

    // When Venti is configured, gateway call would go here
    try {
      createPayment({ amount: totalClp, method: paymentMethod });
    } catch (e) {
      paymentData.status = 'pending';
      var payment = await prisma.payment.create({ data: paymentData });
      return res.status(201).json({
        ...payment,
        gatewayStatus: 'NOT_CONFIGURED',
        message: e.message
      });
    }
  } catch (err) {
    console.error('Create payment error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Gateway status
router.get('/gateway/status', requireAuth, (_req, res) => {
  res.json({
    gateway: 'Venti',
    status: VentiStatus,
    message: VentiStatus === 'NOT_CONFIGURED'
      ? 'Pasarela de pago pendiente de integración'
      : 'Pasarela de pago activa'
  });
});

export default router;
