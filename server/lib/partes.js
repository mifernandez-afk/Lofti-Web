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
  /* Se piden TODAS las filas, revocadas incluidas, y el respaldo histórico se
     decide con eso.

     Antes la consulta filtraba `revokedAt: null` y la lista quedaba vacía al
     revocar, de modo que se caía al respaldo histórico, que al titular le
     devuelve canPay y canSign. Revocar a alguien le devolvía exactamente las
     facultades que se le acababan de quitar, y seguía pagando y abriendo
     términos. La asimetría lo delataba: una participación caducada por
     `toDate` sí cerraba bien, porque ese filtro corre después.

     El respaldo histórico es para contratos anteriores a las partes, es decir
     para quien no tiene ninguna fila. Quien tiene una fila se rige por ella,
     diga lo que diga. */
  const todas = await prisma.contractParty.findMany({
    where: { contractId: contract.id, userId }
  });
  return vigentesDe(todas, contract, userId, hoy);
}

/**
 * La decisión, sin base de datos. Separada para poder probarla: es la regla
 * que decide quién firma y quién paga, y antes no tenía ninguna prueba.
 */
export function vigentesDe(todas, contract, userId, hoy = new Date()) {
  if (todas.length === 0) {
    const h = facultadesHistoricas(contract, userId);
    return h ? [h] : [];
  }

  const dia = hoy.toISOString().slice(0, 10);
  return todas.filter((p) => !p.revokedAt && p.fromDate <= dia && (!p.toDate || p.toDate >= dia));
}

/** Cierto si alguna participación vigente concede la facultad pedida. */
export async function puede(contract, userId, facultad, hoy = new Date()) {
  const vigentes = await participacionesVigentes(contract, userId, hoy);
  return vigentes.some((p) => p[facultad] === true);
}

/**
 * Filtro de Prisma para listar lo que una persona puede ver de los contratos.
 * Es `vigentesDe` dicha en forma de consulta, y tiene que decir lo mismo.
 *
 * Antes decía otra cosa. Las ramas `tenantId` y `ownerId` casaban sin
 * condición, de modo que el respaldo histórico se aplicaba también a quien sí
 * tenía fila; y la rama de partes comprobaba la revocación pero no la ventana
 * de vigencia. Quien tenía la participación revocada, o caducada, o con
 * canViewPayments en falso, recibía 403 al leer un pago suelto y todos los
 * pagos del contrato al listarlos. Las dos formas derivaron porque ninguna
 * prueba ejercitaba esta.
 */
export function filtroContratosVisibles(userId, hoy = new Date()) {
  const dia = hoy.toISOString().slice(0, 10);
  return {
    OR: [
      /* El respaldo histórico es para quien no tiene ninguna fila. */
      {
        AND: [
          { parties: { none: { userId } } },
          { OR: [{ tenantId: userId }, { ownerId: userId }] }
        ]
      },
      {
        parties: {
          some: {
            userId, revokedAt: null, canViewPayments: true,
            fromDate: { lte: dia },
            OR: [{ toDate: null }, { toDate: { gte: dia } }]
          }
        }
      }
    ]
  };
}
