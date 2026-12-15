/**
 * Quién puede hacer qué en un contrato.
 *
 * Durante la migración conviven dos formas de decirlo: ContractParty, que es
 * la buena, y el par tenantId/ownerId del propio contrato, que es la que hay
 * en los contratos todavía no migrados. Estas funciones consultan primero las
 * partes y solo caen al titular histórico cuando el contrato no tiene ninguna.
 *
 * El respaldo no es permanente: desaparece cuando todos los contratos estén
 * migrados. Mientras tanto, quitarlo dejaría sin pagar a quien ya arrienda.
 */
import prisma from './prisma.js';

/* Facultad concedida por rol cuando el contrato aún no tiene partes. El
   titular paga, los dos firman y los dos ven. Nadie más existe todavía. */
function facultadesHistoricas(contract, userId) {
  if (contract.tenantId === userId) {
    return { role: 'titular', canPay: true, canSign: true, canViewContract: true, canViewPayments: true, historico: true };
  }
  if (contract.ownerId === userId) {
    return { role: 'propietario', canPay: false, canSign: true, canViewContract: true, canViewPayments: true, historico: true };
  }
  return null;
}

/**
 * Devuelve las participaciones vigentes de una persona en un contrato, o el
 * equivalente histórico. Vigente = no revocada y dentro de fromDate/toDate.
 */
export async function participacionesVigentes(contract, userId, hoy = new Date()) {
  const partes = await prisma.contractParty.findMany({
    where: { contractId: contract.id, userId, revokedAt: null }
  });

  if (partes.length === 0) {
    const h = facultadesHistoricas(contract, userId);
    return h ? [h] : [];
  }

  const dia = hoy.toISOString().slice(0, 10);
  return partes.filter((p) => p.fromDate <= dia && (!p.toDate || p.toDate >= dia));
}

/** Cierto si alguna participación vigente concede la facultad pedida. */
export async function puede(contract, userId, facultad, hoy = new Date()) {
  const vigentes = await participacionesVigentes(contract, userId, hoy);
  return vigentes.some((p) => p[facultad] === true);
}

/**
 * Filtro de Prisma para listar lo que una persona puede ver de los contratos.
 * Incluye el titular histórico porque hay contratos sin partes.
 */
export function filtroContratosVisibles(userId) {
  return {
    OR: [
      { tenantId: userId },
      { ownerId: userId },
      { parties: { some: { userId, revokedAt: null, canViewPayments: true } } }
    ]
  };
}
