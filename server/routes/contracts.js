import { Router } from 'express';
import { readFile, unlink } from 'fs/promises';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { SignatureStatus } from '../lib/signature-adapter.js';
import config from '../lib/config.js';
import { MAX_FILES, getUpload, errorDeSubida } from '../lib/photo-upload.js';
import { examinarFoto } from '../lib/photo-integrity.js';
import { esFecha } from '../lib/terminacion.js';

const router = Router();

const VALID_TRANSITIONS = {
  draft: ['in_review', 'cancelled'],
  in_review: ['draft', 'pending_acceptance', 'cancelled'],
  pending_acceptance: ['in_review', 'pending_signature', 'cancelled'],
  pending_signature: ['in_review', 'signed'],
  signed: ['active'],
  /* `active → terminated` salio de aqui a proposito. Pasaba por el
     controlador generico con rol «either»: una sola parte podia dejar un
     arriendo vigente marcado como terminado, sin respaldo y sin rastro.
     Terminar ahora pide via, parte autorizada y respaldo, y vive en
     routes/terminaciones.js. */
  active: [],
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
  /* 'pending_signature->signed' no se resuelve por rol: exige las dos firmas.
     Ver la comprobación en el handler de estado. Con 'either' bastaba que una
     de las partes se moviera para dejar el contrato como firmado por ambas, y
     `signed` es precondición de la terminación y de las fotos de entrada.
     Hoy lo tapa el interruptor ELECTRONIC_SIGNATURE_ENABLED, que está
     apagado; el día que se conecte la firma, el interruptor ya no estaría. */
  'signed->active': 'owner',
  /* 'active->terminated' ya no se resuelve aqui: ver routes/terminaciones.js */
};

// List contracts for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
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

    const userId = req.userId;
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

    const userId = req.userId;
    if (neg.tenantId !== userId && neg.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const terms = neg.proposals[0];
    if (!terms) return res.status(400).json({ error: 'Sin propuesta acordada' });

    /* La lectura y la escritura van en la misma transacción. Antes se
       comprobaba que no hubiera contrato y después se creaba, las dos cosas
       sueltas: dos peticiones simultáneas pasaban las dos la comprobación y la
       misma negociación acababa con dos contratos vivos, cada uno con su
       máquina de estados y su libro de pagos. `negotiationId` no tiene
       restricción de unicidad en la base, y no puede tenerla a secas: el
       `notIn` de abajo permite a propósito un contrato sucesor después de una
       cancelación. Mismo patrón que terminaciones.js. */
    const contract = await prisma.$transaction(async (tx) => {
      const existing = await tx.contract.findFirst({
        where: { negotiationId: neg.id, status: { notIn: ['terminated', 'cancelled'] } }
      });
      if (existing) {
        const e = new Error('CONTRATO_DUPLICADO');
        e.contractId = existing.id;
        throw e;
      }
      return tx.contract.create({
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
    });
    res.status(201).json(contract);
  } catch (err) {
    if (err && err.message === 'CONTRATO_DUPLICADO') {
      return res.status(409).json({
        error: 'Ya existe un contrato para esta negociación',
        contractId: err.contractId
      });
    }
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

    const userId = req.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    if (contract.status !== 'draft' && contract.status !== 'in_review') {
      return res.status(400).json({ error: 'Solo contratos en borrador o revisión pueden ser modificados' });
    }

    /* Los nombres estaban en lista blanca pero los valores no se revisaban:
       cualquiera de las dos partes podía dejar la renta en 1 peso, o una
       fecha que no existe, sin pasar por una propuesta ni por la aceptación
       de la otra. Las mismas comprobaciones que hace negotiations.js antes de
       acordar los términos. La renta de aquí alimenta quoteMonthly. */
    const allowedFields = ['rentClp', 'durationMonths', 'startDate', 'depositMonths', 'commonExpenses', 'pets', 'specialTerms'];
    const data = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) data[key] = req.body[key];
    }

    if (data.rentClp !== undefined
        && (!Number.isSafeInteger(data.rentClp) || data.rentClp <= 0)) {
      return res.status(400).json({ error: 'Renta inválida' });
    }
    if (data.durationMonths !== undefined
        && (!Number.isSafeInteger(data.durationMonths) || data.durationMonths < 1 || data.durationMonths > 60)) {
      return res.status(400).json({ error: 'Duración inválida (1-60 meses)' });
    }
    if (data.depositMonths !== undefined
        && (!Number.isSafeInteger(data.depositMonths) || data.depositMonths < 0 || data.depositMonths > 12)) {
      return res.status(400).json({ error: 'Meses de garantía inválidos (0-12)' });
    }
    if (data.startDate !== undefined && !esFecha(data.startDate)) {
      return res.status(400).json({ error: 'La fecha de inicio tiene que ser una fecha real, en formato AAAA-MM-DD' });
    }
    for (const key of ['commonExpenses', 'pets']) {
      if (data[key] !== undefined
          && (typeof data[key] !== 'string' || data[key].length > 200)) {
        return res.status(400).json({ error: 'Valor inválido en ' + key });
      }
    }
    if (data.specialTerms !== undefined && data.specialTerms !== null
        && (typeof data.specialTerms !== 'string' || data.specialTerms.length > 5000)) {
      return res.status(400).json({ error: 'Términos especiales exceden largo máximo' });
    }

    data.version = contract.version + 1;

    /* El `where` afirma el estado contra el que se validó el congelado de
       arriba. Sin él la condición se comprobaba contra una lectura vieja y la
       escritura iba con `where: { id }` a secas: se podían escribir términos
       nuevos sobre un contrato que entretanto había salido de la ventana
       editable. Prisma devuelve P2025 cuando ya no calza, y eso se traduce en
       «vuelve a leerlo». */
    const [updated] = await prisma.$transaction([
      prisma.contract.update({ where: { id, status: contract.status }, data }),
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
    if (err && err.code === 'P2025') {
      return res.status(409).json({
        error: 'El contrato cambió de estado mientras tanto. Vuelve a leerlo antes de modificarlo.'
      });
    }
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

    const userId = req.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const allowed = VALID_TRANSITIONS[contract.status] || [];
    if (!allowed.includes(newStatus)) {
      /* Quien venga del atajo viejo tiene que saber adonde ir. */
      if (contract.status === 'active' && newStatus === 'terminated') {
        return res.status(409).json({
          error: 'Un arriendo vigente no se termina desde aquí.',
          message: 'Abre una solicitud de término con su vía y su respaldo.',
          route: `POST /api/contracts/${contract.id}/termination`
        });
      }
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

    /* Un contrato firmado lo firman las dos partes. Ninguna ruta escribe
       todavía estos campos, así que hoy la transición no ocurre: es lo
       correcto mientras no haya firma electrónica de verdad, porque un
       contrato en `signed` sin firmas afirma algo que no pasó. */
    if (newStatus === 'signed' && !(contract.tenantSigned && contract.ownerSigned)) {
      return res.status(400).json({
        error: 'Faltan firmas',
        signatureProvider: SignatureStatus,
        message: 'Un contrato queda firmado cuando firman el arrendatario y el propietario (Ley 19.799)'
      });
    }

    if (newStatus === 'pending_signature' && !config.features.ELECTRONIC_SIGNATURE_ENABLED) {
      return res.status(400).json({
        error: 'Firma electrónica no disponible',
        signatureProvider: SignatureStatus,
        message: 'Proveedor de firma electrónica pendiente de integración (Ley 19.799)'
      });
    }

    /* El `where` vuelve a exigir el estado contra el que se validó la tabla de
       transiciones. Sin él, dos peticiones simultáneas leían el mismo estado,
       las dos pasaban la tabla y la segunda escribía encima: un contrato que
       la otra parte acababa de cancelar volvía a estar vivo, y «cancelled»
       dejaba de ser final. P2025 significa que la vista con la que se decidió
       ya no vale.

       La bitácora va en la misma transacción que el cambio: un estado que se
       movió sin su evento, o un evento de un cambio que no llegó a escribirse,
       serían peores que no tener bitácora. No usa ContractVersion, que guarda
       el texto del contrato y no admite dos filas por versión. */
    const [updated] = await prisma.$transaction([
      prisma.contract.update({
        where: { id, status: contract.status },
        data: { status: newStatus }
      }),
      prisma.contractStatusEvent.create({
        data: {
          contractId: contract.id,
          actorId: userId,
          fromStatus: contract.status,
          toStatus: newStatus
        }
      })
    ]);
    res.json(updated);
  } catch (err) {
    if (err && err.code === 'P2025') {
      return res.status(409).json({
        error: 'El contrato cambió de estado mientras tanto. Vuelve a leerlo antes de decidir.'
      });
    }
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

    const userId = req.userId;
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

/* Bitácora de estados. Aparte de /versions, que devuelve el texto del contrato
   y cuya forma no se toca: son dos historiales distintos, y una bitácora que
   nadie puede leer no es una bitácora. */
router.get('/:id/status-events', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const contract = await prisma.contract.findUnique({ where: { id }, select: { tenantId: true, ownerId: true } });
    if (!contract) return res.status(404).json({ error: 'Contrato no encontrado' });

    const userId = req.userId;
    if (contract.tenantId !== userId && contract.ownerId !== userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const events = await prisma.contractStatusEvent.findMany({
      where: { contractId: id },
      orderBy: { id: 'asc' }
    });
    res.json(events);
  } catch (err) {
    console.error('Contract status events error:', err);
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

// ─── Estado del inmueble: fotografías de entrada y de salida ───

const FASES = ['entrada', 'salida'];

/* Cuándo tiene sentido registrar cada fase. La entrada se documenta cuando ya
   hay contrato firmado; la salida, cuando el arriendo está corriendo o recién
   terminó. Fuera de eso, no hay nada que documentar. */
const ESTADOS_POR_FASE = {
  entrada: ['signed', 'active'],
  salida: ['active', 'terminated']
};

const MAX_ROOM = 80;
const MAX_CAPTION = 300;

async function contratoDeLaParte(id, userId) {
  if (!Number.isInteger(id)) return { error: 'Contrato no válido', code: 400 };
  const contract = await prisma.contract.findUnique({ where: { id } });
  if (!contract) return { error: 'Contrato no encontrado', code: 404 };
  if (contract.tenantId !== userId && contract.ownerId !== userId) {
    return { error: 'Sin acceso a este contrato', code: 403 };
  }
  return { contract };
}

function faseCerrada(fase) {
  return !!(fase && fase.tenantConfirmedAt && fase.ownerConfirmedAt);
}

function salidaPublica(p) {
  return {
    id: p.id,
    phase: p.phase,
    room: p.room,
    caption: p.caption,
    url: `/api/uploads/photos/${p.filename}`,
    addedById: p.addedById,
    /* El respaldo: lo calculó el servidor sobre los bytes que recibió. */
    sha256: p.sha256,
    bytes: p.bytes,
    receivedAt: p.receivedAt,
    /* Señales, no veredicto. El EXIF lo escribe la cámara y se puede editar. */
    signals: JSON.parse(p.signals || '[]'),
    camera: [p.exifMake, p.exifModel].filter(Boolean).join(' ') || null,
    capturedAt: p.exifDateTimeOriginal || null
  };
}

router.get('/:id/condition-photos', requireAuth, async (req, res) => {
  try {
    const { contract, error, code } = await contratoDeLaParte(parseInt(req.params.id, 10), req.session.userId);
    if (error) return res.status(code).json({ error });

    const [photos, phases] = await Promise.all([
      prisma.conditionPhoto.findMany({ where: { contractId: contract.id }, orderBy: { id: 'asc' } }),
      prisma.conditionPhase.findMany({ where: { contractId: contract.id } })
    ]);

    /* Quién es quien pregunta: el cliente no tiene por qué deducirlo, y si lo
       dedujera mal mostraría la confirmación de la otra parte como propia. */
    const porFase = { youAre: contract.tenantId === req.session.userId ? 'tenant' : 'owner' };
    for (const f of FASES) {
      const estado = phases.find(p => p.phase === f) || null;
      porFase[f] = {
        photos: photos.filter(p => p.phase === f).map(salidaPublica),
        tenantConfirmedAt: estado ? estado.tenantConfirmedAt : null,
        ownerConfirmedAt: estado ? estado.ownerConfirmedAt : null,
        closed: faseCerrada(estado),
        canAdd: !faseCerrada(estado) && ESTADOS_POR_FASE[f].includes(contract.status)
      };
    }
    res.json(porFase);
  } catch (err) {
    console.error('Condition photos list error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/:id/condition-photos', requireAuth, async (req, res) => {
  const borrar = async (files) => {
    for (const f of files || []) { try { await unlink(f.path); } catch { /* ya no está */ } }
  };
  try {
    const { contract, error, code } = await contratoDeLaParte(parseInt(req.params.id, 10), req.session.userId);
    if (error) return res.status(code).json({ error });

    const m = await getUpload();
    m.array('photos', MAX_FILES)(req, res, async (err) => {
      try {
        if (err) return res.status(400).json({ error: errorDeSubida(err) });
        if (!req.files || req.files.length === 0) {
          return res.status(400).json({ error: 'No se recibieron fotos' });
        }

        const phase = String(req.body.phase || '').trim();
        const room = String(req.body.room || '').trim();
        const caption = String(req.body.caption || '').trim();

        if (!FASES.includes(phase)) {
          await borrar(req.files);
          return res.status(400).json({ error: 'La fase debe ser "entrada" o "salida"' });
        }
        if (!room || room.length > MAX_ROOM) {
          await borrar(req.files);
          return res.status(400).json({ error: 'Indica el espacio que se fotografió' });
        }
        if (caption.length > MAX_CAPTION) {
          await borrar(req.files);
          return res.status(400).json({ error: 'La descripción es demasiado larga' });
        }
        if (!ESTADOS_POR_FASE[phase].includes(contract.status)) {
          await borrar(req.files);
          return res.status(409).json({
            error: phase === 'entrada'
              ? 'El estado de entrada se registra con el contrato firmado.'
              : 'El estado de salida se registra con el arriendo en curso o terminado.'
          });
        }

        const estado = await prisma.conditionPhase.findUnique({
          where: { contractId_phase: { contractId: contract.id, phase } }
        });
        if (faseCerrada(estado)) {
          await borrar(req.files);
          return res.status(409).json({
            error: 'Las dos partes ya confirmaron este registro; no admite más fotografías.'
          });
        }

        /* El servidor examina los bytes que quedaron en disco, no lo que diga
           el navegador: el hash y la hora son suyos. */
        const creadas = [];
        for (const f of req.files) {
          const bytes = await readFile(f.path);
          const x = examinarFoto(bytes);
          creadas.push(await prisma.conditionPhoto.create({
            data: {
              contractId: contract.id,
              phase, room,
              caption: caption || null,
              filename: f.filename,
              addedById: req.session.userId,
              sha256: x.hash,
              bytes: x.bytes,
              receivedAt: new Date(x.recibidaEn),
              exifMake: x.exif.make,
              exifModel: x.exif.model,
              exifSoftware: x.exif.software,
              exifDateTimeOriginal: x.exif.dateTimeOriginal,
              exifHasGps: x.exif.hasGps,
              signals: JSON.stringify(x.senales)
            }
          }));
        }

        /* Abrir la fase si es la primera fotografía, para que la confirmación
           de cada parte tenga dónde quedar registrada. upsert y no create: si
           las dos partes suben la primera fotografía a la vez, las dos leyeron
           que la fase no existía y la segunda rompe el índice único. */
        await prisma.conditionPhase.upsert({
          where: { contractId_phase: { contractId: contract.id, phase } },
          update: {},
          create: { contractId: contract.id, phase }
        });

        res.status(201).json(creadas.map(salidaPublica));
      } catch (e) {
        console.error('Condition photo save error:', e);
        await borrar(req.files);
        res.status(500).json({ error: 'Error interno' });
      }
    });
  } catch (err) {
    console.error('Condition photo error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/:id/condition-photos/:phase/confirm', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { contract, error, code } = await contratoDeLaParte(parseInt(req.params.id, 10), userId);
    if (error) return res.status(code).json({ error });

    const phase = String(req.params.phase || '');
    if (!FASES.includes(phase)) return res.status(400).json({ error: 'Fase no válida' });

    const estado = await prisma.conditionPhase.findUnique({
      where: { contractId_phase: { contractId: contract.id, phase } }
    });
    if (!estado) return res.status(409).json({ error: 'Todavía no hay fotografías de esta fase' });
    if (faseCerrada(estado)) return res.status(409).json({ error: 'Este registro ya está cerrado' });

    const esInquilino = contract.tenantId === userId;
    if (esInquilino ? estado.tenantConfirmedAt : estado.ownerConfirmedAt) {
      return res.status(409).json({ error: 'Ya confirmaste este registro' });
    }

    const actualizado = await prisma.conditionPhase.update({
      where: { id: estado.id },
      data: esInquilino ? { tenantConfirmedAt: new Date() } : { ownerConfirmedAt: new Date() }
    });

    res.json({
      phase,
      tenantConfirmedAt: actualizado.tenantConfirmedAt,
      ownerConfirmedAt: actualizado.ownerConfirmedAt,
      closed: faseCerrada(actualizado)
    });
  } catch (err) {
    console.error('Condition phase confirm error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
