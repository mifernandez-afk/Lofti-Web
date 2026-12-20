/**
 * Migración aditiva: contratos de un titular → partes, reparto y cuentas.
 *
 * Qué hace. Por cada contrato existente crea dos filas en ContractParty —el
 * arrendatario como «titular» y el dueño como «propietario»—, un plan de
 * reparto por concepto que asigna el 100 % al titular, y una cuenta mensual
 * por cada Payment ya registrado, con su cuota asignada.
 *
 * Qué NO hace. No toca Contract.tenantId, Contract.ownerId, tenantSigned,
 * ownerSigned ni ninguna fila de Payment. El titular histórico se conserva y
 * el libro de pagos queda intacto: esta migración solo añade la capa nueva al
 * lado de la vieja, para poder comparar las dos antes de apoyarse en ella.
 *
 * Cómo se revierte. `node scripts/migrar-partes.mjs --revertir` borra
 * exclusivamente las filas de los modelos nuevos. Como no se modificó nada
 * preexistente, revertir deja la base igual que antes de la migración.
 *
 * Uso:
 *   node scripts/migrar-partes.mjs --ensayo      solo informa, no escribe
 *   node scripts/migrar-partes.mjs               migra
 *   node scripts/migrar-partes.mjs --revertir    deshace lo añadido
 */
import prisma from '../lib/prisma.js';
import { repartirMonto } from '../../js/pricing-core.mjs';

const args = new Set(process.argv.slice(2));
const ENSAYO = args.has('--ensayo');
const REVERTIR = args.has('--revertir');

const CONCEPTOS = ['rent', 'lofti_fee'];

function periodo(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/* El día de vencimiento que ya usa el resto del producto. */
function vencimiento(year, month) {
  return `${periodo(year, month)}-05`;
}

async function conteos() {
  const [parties, signatures, plans, shares, accounts, charges, contracts, payments] =
    await Promise.all([
      prisma.contractParty.count(),
      prisma.partySignature.count(),
      prisma.distributionPlan.count(),
      prisma.distributionShare.count(),
      prisma.monthlyAccount.count(),
      prisma.accountCharge.count(),
      prisma.contract.count(),
      prisma.payment.count()
    ]);
  return { contracts, payments, parties, signatures, plans, shares, accounts, charges };
}

/* Misma guarda que prisma/seed.js, y por el mismo motivo: abajo hay seis
   deleteMany({}) sin filtro contra lo que apunte DATABASE_URL. El recuento de
   contratos y pagos del final avisa después del borrado, no antes. */
function comprobarEntorno(accion) {
  const entorno = process.env.NODE_ENV;
  if (entorno === 'production' || entorno === 'staging') {
    console.error(`${accion} no se ejecuta con NODE_ENV=${entorno}.`);
    process.exit(1);
  }
  const url = process.env.DATABASE_URL || '';
  if (url && !/^file:/.test(url)) {
    console.error(`${accion} solo corre contra una base local (file:). DATABASE_URL apunta a otra cosa.`);
    process.exit(1);
  }
}

async function revertir() {
  comprobarEntorno('La reversión');
  const antes = await conteos();
  /* En orden inverso a las dependencias. */
  await prisma.accountCharge.deleteMany({});
  await prisma.monthlyAccount.deleteMany({});
  await prisma.distributionShare.deleteMany({});
  await prisma.distributionPlan.deleteMany({});
  await prisma.partySignature.deleteMany({});
  await prisma.contractParty.deleteMany({});
  const despues = await conteos();
  console.log('Revertido.');
  console.table({ antes, despues });
  if (despues.contracts !== antes.contracts || despues.payments !== antes.payments) {
    throw new Error('La reversión alteró datos preexistentes. Revisar.');
  }
  console.log('Contratos y pagos intactos: la base quedó como antes de migrar.');
}

async function migrar() {
  const antes = await conteos();
  const contratos = await prisma.contract.findMany({
    include: { payments: true },
    orderBy: { id: 'asc' }
  });

  let partesCreadas = 0, planesCreados = 0, cuentasCreadas = 0, cuotasCreadas = 0;
  let devengadoClp = 0, asignadoClp = 0;
  const avisos = [];

  for (const c of contratos) {
    const yaTiene = await prisma.contractParty.count({ where: { contractId: c.id } });
    if (yaTiene > 0) {
      avisos.push(`Contrato ${c.id}: ya tenía partes, se omite.`);
      continue;
    }

    const desde = c.startDate;

    /* El titular firma y paga; el propietario firma y cobra. Nadie más tiene
       facultades hasta que alguien se las dé explícitamente. */
    const titular = {
      contractId: c.id, userId: c.tenantId, role: 'titular', fromDate: desde,
      canSign: true, canPay: true, canViewContract: true, canViewPayments: true,
      canMessage: true, canReportIssue: true
    };
    const duenio = {
      contractId: c.id, userId: c.ownerId, role: 'propietario', fromDate: desde,
      canSign: true, canPay: false, canViewContract: true, canViewPayments: true,
      canMessage: true, canReportIssue: true
    };

    if (ENSAYO) {
      partesCreadas += 2;
      planesCreados += CONCEPTOS.length;
      cuentasCreadas += c.payments.length * CONCEPTOS.length;
      cuotasCreadas += c.payments.length * CONCEPTOS.length;
      for (const p of c.payments) devengadoClp += p.rentClp + p.tenantFeeClp;
      asignadoClp = devengadoClp;
      continue;
    }

    const pTitular = await prisma.contractParty.create({ data: titular });
    const pDuenio = await prisma.contractParty.create({ data: duenio });
    partesCreadas += 2;

    /* Firma por parte y versión, a partir de los booleanos históricos. Sin
       fecha real de firma en el modelo viejo se usa la del contrato, y queda
       dicho aquí para que nadie la lea como hora acreditada. */
    if (c.tenantSigned) {
      await prisma.partySignature.create({
        data: { contractId: c.id, version: c.version, partyId: pTitular.id,
                signedAt: c.updatedAt, method: c.signatureMethod }
      });
    }
    if (c.ownerSigned) {
      await prisma.partySignature.create({
        data: { contractId: c.id, version: c.version, partyId: pDuenio.id,
                signedAt: c.updatedAt, method: c.signatureMethod }
      });
    }

    /* Reparto inicial: todo al titular. Es lo que el contrato de un solo
       arrendatario significaba, escrito de forma explícita. */
    for (const concepto of CONCEPTOS) {
      const plan = await prisma.distributionPlan.create({
        data: {
          contractId: c.id, concept: concepto,
          fromPeriod: desde.slice(0, 7), createdById: c.tenantId
        }
      });
      await prisma.distributionShare.create({
        data: { planId: plan.id, partyId: pTitular.id, numerator: 1, denominator: 1 }
      });
      planesCreados += 1;
    }

    /* Una cuenta mensual por cada pago ya registrado. El importe sale del
       propio Payment, no se recalcula con las tarifas de hoy. */
    for (const p of c.payments) {
      const montos = { rent: p.rentClp, lofti_fee: p.tenantFeeClp };
      for (const concepto of CONCEPTOS) {
        const monto = montos[concepto];
        const cuenta = await prisma.monthlyAccount.create({
          data: {
            contractId: c.id, periodYear: p.periodYear, periodMonth: p.periodMonth,
            concept: concepto, accruedClp: monto,
            dueDate: vencimiento(p.periodYear, p.periodMonth),
            closedAt: p.status === 'completed' ? p.paidAt : null
          }
        });
        const reparto = repartirMonto(monto, [
          { partyId: pTitular.id, numerator: 1, denominator: 1 }
        ]);
        for (const r of reparto) {
          await prisma.accountCharge.create({
            data: { accountId: cuenta.id, partyId: r.partyId, amountClp: r.amountClp }
          });
          asignadoClp += r.amountClp;
          cuotasCreadas += 1;
        }
        devengadoClp += monto;
        cuentasCreadas += 1;
      }
    }
  }

  const despues = ENSAYO ? antes : await conteos();

  console.log(ENSAYO ? 'ENSAYO · no se escribió nada' : 'Migración aplicada');
  console.table({
    contratos: contratos.length,
    partes: partesCreadas, planes: planesCreados,
    cuentas: cuentasCreadas, cuotas: cuotasCreadas
  });
  console.log(`Devengado: $${devengadoClp.toLocaleString('es-CL')}`);
  console.log(`Asignado:  $${asignadoClp.toLocaleString('es-CL')}`);

  if (devengadoClp !== asignadoClp) {
    throw new Error(`Conciliación fallida: devengado ${devengadoClp} ≠ asignado ${asignadoClp}`);
  }
  console.log('Conciliación al peso: correcta.');

  if (!ENSAYO) {
    if (despues.contracts !== antes.contracts || despues.payments !== antes.payments) {
      throw new Error('La migración alteró contratos o pagos. No debería: es aditiva.');
    }
    console.log(`Contratos ${despues.contracts} y pagos ${despues.payments}: sin cambios.`);
  }
  for (const a of avisos) console.log('·', a);
}

try {
  if (REVERTIR) await revertir();
  else await migrar();
} finally {
  await prisma.$disconnect();
}
