import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { VentiStatus, createPayment } from '../lib/venti-adapter.js';
import { quoteMonthly } from '../lib/pricing.js';
import { puede, filtroContratosVisibles } from '../lib/partes.js';

const router = Router();

// List payments for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { contractId, status, year, page = 1, pageSize = 20 } = req.query;
    const safePage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.min(100, Math.max(1, Number(pageSize) || 20));

    const where = { contract: filtroContratosVisibles(userId) };
    if (contractId) {
      const cid = Number(contractId);
      if (!Number.isFinite(cid)) return res.status(400).json({ error: 'contractId inválido' });
      where.contractId = cid;
    }
    if (status) {
      var VALID_STATUSES = ['pending', 'processing', 'completed', 'failed', 'refunded'];
      if (!VALID_STATUSES.includes(status)) return res.status(400).json({ error: 'Estado inválido' });
      where.status = status;
    }
    if (year) {
      const y = Number(year);
      if (!Number.isFinite(y)) return res.status(400).json({ error: 'Año inválido' });
      where.periodYear = y;
    }

    const skip = (safePage - 1) * safePageSize;
    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        /* select explícito, no include a secas. Sin él Prisma devolvía TODOS
           los campos escalares del pago, incluidos idempotencyKey y gatewayRef,
           que son referencias internas de la pasarela y no le hacen falta a
           ninguna vista. Esto le pasaba a cualquier llamante legítimo en
           cualquier llamada, no solo a quien tenga la participación revocada. */
        select: {
          id: true,
          contractId: true,
          tenantId: true,
          ownerId: true,
          periodMonth: true,
          periodYear: true,
          rentClp: true,
          tenantFeeClp: true,
          ownerFeeClp: true,
          ventiFeeClp: true,
          totalClp: true,
          paymentMethod: true,
          status: true,
          paidAt: true,
          createdAt: true,
          updatedAt: true,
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

    const userId = req.userId;
    if (!(await puede(payment.contract, userId, 'canViewPayments'))) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    /* La lista hermana ya saca idempotencyKey y gatewayRef con un select
       explícito; el detalle los seguía publicando. Son referencias internas de
       la pasarela y no le hacen falta a ninguna vista. Se quitan al responder y
       no en la consulta, porque `puede` necesita el contrato entero. */
    const { idempotencyKey: _ik, gatewayRef: _gr, ...publico } = payment;
    res.json(publico);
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
    // Step 1: Auth — already handled by requireAuth middleware
    var userId = req.userId;

    // Step 2: Validate input (done above)

    // Step 3: Identify — load contract and verify parties
    var contract = await prisma.contract.findUnique({ where: { id: Number(contractId) } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    /* Paso 4: autorizar. Pagar es una facultad de la parte, no una propiedad
       del contrato: un coarrendatario o un aportante autorizado tambien
       pueden, y el titular historico sigue pudiendo mientras no se migre. */
    if (!(await puede(contract, userId, 'canPay'))) {
      return res.status(403).json({ error: 'No tienes autorizacion vigente para pagar este contrato' });
    }

    // Step 5: Validate obligation — contract must be active
    if (contract.status !== 'active') {
      return res.status(400).json({ error: 'Contrato debe estar activo para pagos' });
    }

    // Step 6: Check idempotency — scoped to tenant to prevent cross-user disclosure
    var existing = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.tenantId !== userId) {
        return res.status(409).json({ error: 'Clave de idempotencia ya utilizada' });
      }
      return res.json(existing);
    }

    // Duplicate period check
    var dupPeriod = await prisma.payment.findFirst({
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

    // Step 7: Create — use centralized quoteMonthly for fees
    var quote = quoteMonthly({ rentClp: contract.rentClp, method: paymentMethod });

    var paymentData = {
      contractId: contract.id,
      tenantId: contract.tenantId,
      ownerId: contract.ownerId,
      periodMonth: Number(periodMonth),
      periodYear: Number(periodYear),
      rentClp: contract.rentClp,
      /* De quote, no escritos a mano: el comentario de arriba dice
         «centralized quoteMonthly for fees» y dos líneas después los ponía
         a mano. pricing-core ya devuelve los dos. */
      tenantFeeClp: quote.tenantFeeClp,
      ownerFeeClp: quote.landlordFeeClp,
      ventiFeeClp: quote.ventiFeeClp,
      totalClp: quote.tenantTotalClp,
      paymentMethod: paymentMethod,
      idempotencyKey: idempotencyKey,
      status: 'pending'
    };

    // Step 8: Process — Venti NOT_CONFIGURED means payment stays pending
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
      createPayment({ amount: quote.tenantTotalClp, method: paymentMethod });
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
    /* Payment conserva su unico por contrato, mes y anio: un contrato no
       devenga dos veces el mismo mes. Con varios pagadores eso se nota, y
       antes salia como «Error interno». Hasta que las rutas usen la cuenta
       mensual y los aportes, se dice lo que de verdad pasa. */
    if (err && err.code === 'P2002') {
      return res.status(409).json({
        error: 'Ya existe un cobro para este contrato y periodo. El reparto entre varios pagadores todavia no esta disponible en esta ruta.'
      });
    }
    // Step 9: Log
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
