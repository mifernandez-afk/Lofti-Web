/**
 * Término del arriendo: autorización, vías y transiciones.
 *
 * Por qué existe. Hasta ahora `active → terminated` pasaba por el controlador
 * genérico de cambios de estado con rol «either»: cualquiera de las dos partes
 * podía mandar un PATCH y dejar un arriendo vigente marcado como terminado, de
 * una sola voluntad, sin respaldo y sin rastro de quién ni por qué. Ese atajo
 * se retiró del flujo genérico. Terminar ahora pasa por aquí.
 *
 * Qué separa. Proponer no termina. Mientras una solicitud se negocia el
 * contrato sigue `active`, porque el estado jurídico no lo cambia una
 * intención: lo cambia un término efectivo acreditado. Y el término efectivo,
 * la restitución del inmueble y el saldo son tres fechas distintas que esta
 * capa nunca mezcla.
 *
 * Qué no hace. No certifica la validez legal de un aviso, no calcula multas,
 * no deduce el efecto de una cláusula y no cierra nada por vencimiento de
 * plazo. El silencio de la contraparte no es aceptación.
 */

/* Vías de término. Cada una exige su propio respaldo, porque no acreditan lo
   mismo: un acuerdo entre partes no es un aviso unilateral. */
export const VIAS = {
  mutuo_acuerdo: {
    etiqueta: 'Término de común acuerdo',
    /* Hace falta que la otra parte acepte la propuesta. */
    requiereAceptacion: true,
    respaldo: 'acuerdo'
  },
  aviso_no_renovacion: {
    etiqueta: 'Aviso de no renovación',
    /* Un aviso no pide permiso a la contraparte. Lo que sí hace falta es
       constancia del medio y de la fecha de recepción, que se registra como
       evidencia y no se da por acreditada sola. */
    requiereAceptacion: false,
    respaldo: 'constancia_de_aviso'
  },
  anticipado_clausula: {
    etiqueta: 'Término anticipado según cláusula',
    requiereAceptacion: false,
    respaldo: 'clausula_y_antecedentes'
  },
  registro_externo: {
    etiqueta: 'Registro de un término ocurrido fuera de Lofti',
    /* Para poder revisar un término ya acreditado afuera sin inventar un
       mutuo acuerdo que nadie pactó. */
    requiereAceptacion: false,
    respaldo: 'constancia_externa'
  }
};

export const ESTADOS = [
  'borrador', 'enviada', 'contrapropuesta', 'acuerdo_pendiente_formalizacion',
  'formalizada', 'retirada', 'rechazada', 'revision_necesaria'
];

/* Tabla explícita de transición, quién puede, qué respaldo exige y qué efecto
   tiene. Lo que no está aquí no se puede hacer. */
const TRANSICIONES = {
  'borrador->enviada':                            { quien: 'iniciador', respaldo: false, efecto: 'ninguno' },
  'enviada->contrapropuesta':                     { quien: 'contraparte', respaldo: false, efecto: 'ninguno' },
  'enviada->acuerdo_pendiente_formalizacion':     { quien: 'contraparte', respaldo: false, efecto: 'ninguno' },
  'enviada->rechazada':                           { quien: 'contraparte', respaldo: false, efecto: 'ninguno' },
  'enviada->retirada':                            { quien: 'iniciador', respaldo: false, efecto: 'ninguno' },
  'contrapropuesta->acuerdo_pendiente_formalizacion': { quien: 'iniciador', respaldo: false, efecto: 'ninguno' },
  'contrapropuesta->rechazada':                   { quien: 'iniciador', respaldo: false, efecto: 'ninguno' },
  'contrapropuesta->contrapropuesta':             { quien: 'cualquiera', respaldo: false, efecto: 'ninguno' },
  'contrapropuesta->retirada':                    { quien: 'iniciador', respaldo: false, efecto: 'ninguno' },
  /* El único paso que toca el estado del contrato, y pide respaldo. */
  'acuerdo_pendiente_formalizacion->formalizada': { quien: 'cualquiera', respaldo: true, efecto: 'termina' },
  'enviada->formalizada':                         { quien: 'iniciador', respaldo: true, efecto: 'termina', soloViaSinAceptacion: true },
  'revision_necesaria->enviada':                  { quien: 'cualquiera', respaldo: false, efecto: 'ninguno' },
  'revision_necesaria->retirada':                 { quien: 'iniciador', respaldo: false, efecto: 'ninguno' }
};

export function transicionPermitida(desde, hasta) {
  return TRANSICIONES[desde + '->' + hasta] || null;
}

/** Papel del actor en la solicitud: quien la abrió o la otra parte. */
export function papel(solicitud, contrato, userId) {
  if (solicitud.initiatorId === userId) return 'iniciador';
  if (contrato.tenantId === userId || contrato.ownerId === userId) return 'contraparte';
  return null;
}

function papelSirve(exigido, real) {
  if (!real) return false;
  if (exigido === 'cualquiera') return true;
  return exigido === real;
}

/**
 * Comprueba una transición completa y devuelve el motivo exacto del rechazo.
 * Nunca lanza: el llamador decide el código HTTP.
 */
export function revisarTransicion({ solicitud, contrato, userId, hasta, evidencia, ultimoProponenteId }) {
  const papelActor = papel(solicitud, contrato, userId);
  if (!papelActor) return { ok: false, codigo: 403, error: 'No eres parte de este contrato.' };

  const regla = transicionPermitida(solicitud.status, hasta);
  if (!regla) {
    return {
      ok: false, codigo: 409,
      error: `No se puede pasar de «${solicitud.status}» a «${hasta}».`
    };
  }

  if (!papelSirve(regla.quien, papelActor)) {
    /* Aceptar la propuesta propia sería terminar por una sola voluntad. */
    return {
      ok: false, codigo: 403,
      error: regla.quien === 'contraparte'
        ? 'Esta respuesta le corresponde a la otra parte, no a quien hizo la propuesta.'
        : 'Solo quien abrió la solicitud puede hacer esto.'
    };
  }

  /* Quién aceptó no se deduce de quién abrió la solicitud.

     Esta comprobación faltaba y dejaba un rodeo entero abierto. El camino
     directo estaba cerrado: quien abría no podía aceptar su propia propuesta.
     Pero tras una contrapropuesta de la otra parte, «iniciador» volvía a ser
     quien abrió, de modo que podía contraproponer sobre la contrapropuesta
     —permitido a cualquiera— y aceptarse a sí mismo. Resultado: un arriendo
     terminado «de común acuerdo» que la otra parte nunca acordó, con una
     bitácora que parecía una negociación normal.

     Lo que manda es quién hizo la propuesta viva, no quién abrió el trámite.
     Nadie acepta lo que él mismo propuso. */
  if (hasta === 'acuerdo_pendiente_formalizacion'
      && ultimoProponenteId != null && ultimoProponenteId === userId) {
    return {
      ok: false, codigo: 403,
      error: 'Aceptar la propuesta que tú mismo hiciste no termina nada. Le toca a la otra parte.'
    };
  }

  const via = VIAS[solicitud.via];
  if (!via) return { ok: false, codigo: 409, error: 'Vía de término desconocida.' };

  if (regla.soloViaSinAceptacion && via.requiereAceptacion) {
    return {
      ok: false, codigo: 409,
      error: 'Un término de común acuerdo necesita que la otra parte acepte antes de formalizarse.'
    };
  }

  if (regla.respaldo) {
    if (!evidencia || !evidencia.evidenceKind || !evidencia.evidenceRef) {
      return {
        ok: false, codigo: 422,
        error: `Para registrar el término hace falta el respaldo: ${via.respaldo}.`,
        respaldoRequerido: via.respaldo
      };
    }
    if (!evidencia.effectiveEndDate) {
      return {
        ok: false, codigo: 422,
        error: 'Falta la fecha de término acreditada. No se deduce de la fecha propuesta.'
      };
    }
  }

  /* El contrato cambió de versión mientras se negociaba: la solicitud se hizo
     sobre otro texto y no se aplica a este sin volver a revisarla. */
  if (regla.efecto === 'termina' && solicitud.contractVersion !== contrato.version) {
    return {
      ok: false, codigo: 409,
      error: 'El contrato cambió de versión desde esta solicitud. Hay que revisarla antes de formalizar.',
      siguiente: 'revision_necesaria'
    };
  }

  return { ok: true, regla: regla, papel: papelActor };
}
