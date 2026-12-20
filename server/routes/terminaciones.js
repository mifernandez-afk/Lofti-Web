/**
 * Término del arriendo. Las reglas están en lib/terminacion.js; aquí solo se
 * leen, se escribe y se responde.
 *
 * El controlador genérico de estados ya no acepta `active → terminated`. Para
 * terminar hay que pasar por estas rutas, que exigen vía, parte autorizada y
 * respaldo, y dejan bitácora de cada paso.
 */
import express from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { puede } from '../lib/partes.js';
import { VIAS, revisarTransicion, papel, esFecha } from '../lib/terminacion.js';

const router = express.Router();

/* Las dos partes ven la solicitud; actuar sobre ella pide además la facultad
   de comprometer el contrato. */
async function cargar(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: 'id inválido' }); return null; }
  const solicitud = await prisma.terminationRequest.findUnique({
    where: { id },
    /* Por id y no por `at`: dos eventos del mismo milisegundo quedaban en
       orden indefinido, y de ahí sale quién hizo la propuesta viva. */
    include: { contract: true, events: { orderBy: { id: 'asc' } } }
  });
  if (!solicitud) { res.status(404).json({ error: 'Solicitud no encontrada' }); return null; }
  if (!papel(solicitud, solicitud.contract, req.userId)) {
    res.status(403).json({ error: 'No autorizado' });
    return null;
  }
  return solicitud;
}

function registrar(tx, solicitud, req, accion, desde, hasta, extra = {}) {
  return tx.terminationEvent.create({
    data: {
      requestId: solicitud.id, actorId: req.userId, action: accion,
      fromStatus: desde, toStatus: hasta,
      note: extra.note ? String(extra.note).slice(0, 500) : null,
      /* Referencia, no el documento: los antecedentes sensibles no se copian
         a la bitácora. */
      evidenceRef: extra.evidenceRef || null
    }
  });
}

/* Abrir una solicitud. El contrato NO cambia de estado. */
router.post('/contracts/:id/termination', requireAuth, async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isInteger(contractId)) return res.status(400).json({ error: 'id inválido' });

  const { via, reason, proposedEndDate, idempotencyKey } = req.body || {};
  if (!VIAS[via]) {
    return res.status(400).json({ error: 'Vía de término no válida', vias: Object.keys(VIAS) });
  }
  /* La fecha propuesta nunca pasaba por esFecha. Ahora que formalizar exige
     que la fecha acreditada sea la aceptada, una propuesta con una fecha
     basura dejaría la solicitud imposible de formalizar: el estado
     «acuerdo_pendiente_formalizacion» no tiene más salida que «formalizada», y
     mientras siga abierta no se puede abrir otra. El arriendo quedaría sin
     forma de terminarse dentro del producto. */
  if (proposedEndDate !== undefined && proposedEndDate !== null && proposedEndDate !== ''
      && !esFecha(proposedEndDate)) {
    return res.status(400).json({ error: 'La fecha propuesta tiene que ser una fecha real, en formato AAAA-MM-DD' });
  }

  try {
    const contrato = await prisma.contract.findUnique({ where: { id: contractId } });
    if (!contrato) return res.status(404).json({ error: 'Contrato no encontrado' });
    if (!(await puede(contrato, req.userId, 'canSign'))) {
      return res.status(403).json({ error: 'No tienes facultad para pedir el término de este contrato.' });
    }
    /* Un contrato ya terminado o cancelado no se vuelve a terminar. */
    if (contrato.status !== 'active' && contrato.status !== 'signed') {
      return res.status(409).json({
        error: 'Solo un contrato firmado o vigente admite una solicitud de término.',
        current: contrato.status
      });
    }

    const creada = await prisma.$transaction(async (tx) => {
      /* La comprobación va DENTRO de la transacción. Fuera, dos peticiones
         simultáneas veían las dos que no había ninguna abierta y creaban dos,
         cada una formalizable por separado: dos términos del mismo arriendo
         con fechas y respaldos distintos. El índice de schema.prisma no es
         único, así que la base no lo impedía. */
      const abierta = await tx.terminationRequest.findFirst({
        where: {
          contractId: contractId,
          status: { notIn: ['retirada', 'rechazada', 'formalizada'] }
        }
      });
      if (abierta) {
        /* Antes de abrir un segundo caso igual, seguir el que ya existe. */
        const e = new Error('YA_ABIERTA');
        e.requestId = abierta.id;
        e.estado = abierta.status;
        throw e;
      }

      const s = await tx.terminationRequest.create({
        data: {
          contractId: contractId, contractVersion: contrato.version,
          initiatorId: req.userId, via: via, status: 'enviada',
          reason: reason ? String(reason).slice(0, 2000) : null,
          proposedEndDate: proposedEndDate || null,
          idempotencyKey: idempotencyKey || null
        }
      });
      await registrar(tx, s, req, 'abrir', null, 'enviada', { note: reason });
      return s;
    });

    res.status(201).json({
      request: creada,
      via: VIAS[via],
      contractStatus: contrato.status,
      aviso: 'Esta solicitud no termina el contrato. El arriendo sigue vigente mientras se revisa.'
    });
  } catch (err) {
    if (err && err.message === 'YA_ABIERTA') {
      return res.status(409).json({
        error: 'Ya hay una solicitud de término abierta para este contrato.',
        requestId: err.requestId, status: err.estado
      });
    }
    if (err && err.code === 'P2002') {
      return res.status(409).json({ error: 'Esta solicitud ya fue registrada.' });
    }
    console.error('Termination create error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/contracts/:id/termination', requireAuth, async (req, res) => {
  const contractId = Number(req.params.id);
  if (!Number.isInteger(contractId)) return res.status(400).json({ error: 'id inválido' });
  try {
    const contrato = await prisma.contract.findUnique({ where: { id: contractId } });
    if (!contrato) return res.status(404).json({ error: 'Contrato no encontrado' });
    if (contrato.tenantId !== req.userId && contrato.ownerId !== req.userId) {
      return res.status(403).json({ error: 'No autorizado' });
    }
    const items = await prisma.terminationRequest.findMany({
      where: { contractId: contractId },
      include: { events: { orderBy: { id: 'asc' } } },
      orderBy: { id: 'desc' }
    });
    res.json({ items, vias: VIAS, contractStatus: contrato.status });
  } catch (err) {
    console.error('Termination list error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/* Un solo sitio para cambiar de estado: la tabla de transiciones decide. */
router.post('/terminations/:id/transition', requireAuth, async (req, res) => {
  const solicitud = await cargar(req, res);
  if (!solicitud) return;

  const { to, note, evidenceKind, evidenceRef, effectiveEndDate, restitutionDate } = req.body || {};
  const evidencia = { evidenceKind, evidenceRef, effectiveEndDate };

  /* Misma comprobación que al abrir: una contrapropuesta con una fecha que no
     existe dejaría la solicitud sin forma de formalizarse. */
  const propuesta = (req.body || {}).proposedEndDate;
  if (propuesta !== undefined && propuesta !== null && propuesta !== '' && !esFecha(propuesta)) {
    return res.status(400).json({ error: 'La fecha propuesta tiene que ser una fecha real, en formato AAAA-MM-DD' });
  }

  /* Quién hizo la propuesta que está viva ahora mismo. Sale de la bitácora,
     que ya se carga ordenada por fecha, y no de quién abrió el trámite: tras
     una contrapropuesta las posiciones se invierten. */
  const ultimoProponenteId = [...(solicitud.events || [])]
    .reverse()
    .find((e) => e.toStatus === 'enviada' || e.toStatus === 'contrapropuesta')?.actorId;

  /* Leer la solicitud pide ser parte; moverla pide además la facultad de
     comprometer el contrato.

     `papel()` mira tenantId/ownerId directamente y no consulta las partes, así
     que alguien a quien se le negó canSign no podía ABRIR un término pero sí
     podía formalizar el que abriera el otro, que es justo el paso que termina
     el arriendo. Y un representante con canSign que no fuera el titular podía
     abrirlo y luego quedaba fuera. La misma facultad que exige crear se exige
     ahora para cada transición. */
  if (!(await puede(solicitud.contract, req.userId, 'canSign'))) {
    return res.status(403).json({
      error: 'No tienes facultad para comprometer este contrato.'
    });
  }

  const revision = revisarTransicion({
    solicitud, contrato: solicitud.contract, userId: req.userId,
    hasta: String(to || ''), evidencia, ultimoProponenteId
  });
  if (!revision.ok) {
    return res.status(revision.codigo).json({
      error: revision.error,
      respaldoRequerido: revision.respaldoRequerido,
      siguiente: revision.siguiente
    });
  }

  try {
    const salida = await prisma.$transaction(async (tx) => {
      /* Releer dentro de la transacción: entre la revisión y la escritura la
         otra parte pudo responder. */
      const vigente = await tx.terminationRequest.findUnique({ where: { id: solicitud.id } });
      if (vigente.status !== solicitud.status) {
        const e = new Error('CAMBIO_CONCURRENTE');
        e.estadoVigente = vigente.status;
        throw e;
      }

      /* El estado del contrato solo se comprobaba al crear la solicitud. Entre
         aquella comprobación y este momento pueden pasar semanas: el contrato
         pudo terminarse o cancelarse por otra vía. Terminar lo ya terminado
         dejaría dos registros de término contradictorios. */
      const contratoVigente = await tx.contract.findUnique({ where: { id: solicitud.contractId } });
      if (revision.regla.efecto === 'termina'
          && contratoVigente.status !== 'active' && contratoVigente.status !== 'signed') {
        const e = new Error('CONTRATO_NO_VIGENTE');
        e.estadoContrato = contratoVigente.status;
        throw e;
      }

      /* Las fechas solo cambian donde hay una propuesta nueva. Antes cualquier
         transición las reescribía, de modo que quien «aceptaba» podía cambiar
         al vuelo la fecha que decía estar aceptando, y la bitácora no dejaba
         rastro del cambio. */
      const esPropuesta = to === 'enviada' || to === 'contrapropuesta';
      const datos = {
        status: to,
        proposedEndDate: esPropuesta
          ? (req.body.proposedEndDate || vigente.proposedEndDate)
          : vigente.proposedEndDate,
        /* La restitución es distinta: no es lo que se propone, sino un hecho
           del término, y llega con la formalización. Se admite también ahí. */
        restitutionDate: (esPropuesta || revision.regla.efecto === 'termina')
          ? (restitutionDate || vigente.restitutionDate)
          : vigente.restitutionDate
      };
      if (revision.regla.efecto === 'termina') {
        datos.effectiveEndDate = effectiveEndDate;
        datos.evidenceKind = evidenceKind;
        datos.evidenceRef = evidenceRef;
      }

      const actualizada = await tx.terminationRequest.update({
        where: { id: solicitud.id }, data: datos
      });
      await registrar(tx, solicitud, req, 'transicion', vigente.status, to, { note, evidenceRef });

      let contrato = solicitud.contract;
      if (revision.regla.efecto === 'termina') {
        /* El único punto del sistema que termina un arriendo. */
        contrato = await tx.contract.update({
          where: { id: solicitud.contractId }, data: { status: 'terminated' }
        });
        /* También en la bitácora de estados del contrato, no solo en la de la
           solicitud: si no, el historial de estados se cortaría justo antes del
           único cambio que de verdad importa. */
        await tx.contractStatusEvent.create({
          data: {
            contractId: solicitud.contractId, actorId: req.userId,
            fromStatus: contratoVigente.status, toStatus: 'terminated'
          }
        });
      }
      return { request: actualizada, contract: contrato };
    });

    res.json(Object.assign(salida, {
      aviso: revision.regla.efecto === 'termina'
        ? 'Término registrado. La restitución del inmueble y el saldo se revisan por separado.'
        : 'El contrato sigue vigente: esta respuesta no lo termina.'
    }));
  } catch (err) {
    if (err && err.message === 'CONTRATO_NO_VIGENTE') {
      return res.status(409).json({
        error: 'Este contrato ya no está vigente: no se puede registrar su término.',
        contractStatus: err.estadoContrato
      });
    }
    if (err && err.message === 'CAMBIO_CONCURRENTE') {
      return res.status(409).json({
        error: 'La otra parte respondió mientras tanto. Vuelve a leer la solicitud antes de decidir.',
        estadoVigente: err.estadoVigente
      });
    }
    console.error('Termination transition error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
