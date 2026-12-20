/**
 * §87 · Pasarela de pago Venti. NO CONFIGURADA.
 *
 * Esto es el hueco, no la integración. Mientras diga NOT_CONFIGURED, Lofti no
 * mueve un peso: POST /api/payments crea el cobro en estado `pending` y
 * responde `gatewayStatus: 'NOT_CONFIGURED'` (server/routes/payments.js).
 * Ninguna pantalla debe decir «pagado» por eso.
 *
 * LO QUE NO SE PUEDE HACER AQUÍ, por decisión del proyecto
 * - Nunca simular la pasarela. Si no hay proveedor, se lanza, no se finge.
 * - Nunca confirmar un pago con un temporizador del navegador. El estado de un
 *   pago lo cambia este módulo contra Venti, o no cambia.
 * - Nunca aceptar el resultado que mande el cliente. El navegador puede pedir
 *   un cobro; no puede declararlo pagado.
 * - Lofti no recauda ni retiene la garantía, y no es parte del contrato de
 *   arriendo. Esta pasarela cobra el arriendo del mes, nada más.
 *
 * QUÉ FALTA ANTES DE ESCRIBIR UNA LÍNEA DE INTEGRACIÓN
 * 1. Contrato firmado con Venti y credenciales de producción y de prueba.
 * 2. La pregunta comercial abierta: quién recibe la renta. index.html marca su
 *    frase como pendiente de validación y pago-rechazado.html dice «Lofti no
 *    recibe la renta». Las dos no pueden ser ciertas, y de cuál lo sea depende
 *    si esto es un cobro por cuenta de terceros o una recaudación propia, que
 *    no es lo mismo ante la CMF.
 * 3. Base real de la comisión Venti. quoteMonthly la calcula hoy sobre la
 *    renta y lo advierte en `warnings`: confirmar base, IVA y condiciones.
 * 4. Reverso probado en el entorno de prueba de Venti antes de tocar nada vivo.
 *
 * CONTRATO QUE DEBE CUMPLIR LA IMPLEMENTACIÓN
 *
 * createPayment({ paymentId, amountClp, method, idempotencyKey, payerRef })
 *   paymentId       entero, el Payment ya creado en la base. No se cobra nada
 *                   que no exista antes como fila: si el proceso muere entre
 *                   el cargo y la escritura, el cobro queda rastreable.
 *   amountClp       entero positivo en CLP. Se recalcula aquí con quoteMonthly
 *                   a partir del contrato, nunca se acepta del cliente.
 *   method          'debit' | 'credit'. Decide la comisión de Venti.
 *   idempotencyKey  la misma clave que ya guarda Payment. Reintentar con la
 *                   misma clave no puede cobrar dos veces.
 *   payerRef        referencia del medio de pago en Venti. Nunca el número de
 *                   la tarjeta, nunca el CVV: eso no pasa por este servidor.
 *   devuelve  { gatewayRef, status: 'pending'|'authorized'|'rejected',
 *              rawStatus, occurredAt }
 *   El estado final no se deduce de esta respuesta: se confirma con
 *   checkPayment o con el webhook. `authorized` no es `paid`.
 *
 * checkPayment({ gatewayRef })
 *   devuelve  { status: 'pending'|'paid'|'rejected'|'refunded', paidAtIso,
 *              amountClp, rawStatus }
 *   Es la única fuente del estado. La ruta que la llame compara `amountClp`
 *   con lo que la base esperaba antes de marcar nada como pagado: un monto
 *   distinto es un incidente, no un pago.
 *
 * refundPayment({ gatewayRef, amountClp, reason })
 *   devuelve  { refundRef, status, occurredAt }
 *   Un reverso no borra el Payment: añade su propio registro. El historial de
 *   un contrato no se reescribe.
 *
 * EL WEBHOOK, QUE TODAVÍA NO EXISTE
 * Hace falta POST /api/payments/webhook/venti con, en este orden: verificar la
 * firma de Venti con el secreto compartido antes de leer el cuerpo; rechazar
 * una firma inválida con 401 y sin tocar la base; descartar un evento repetido
 * por su identificador; y recién entonces escribir el estado. Un webhook sin
 * verificación de firma es una ruta pública que marca pagos como pagados.
 *
 * VARIABLES DE ENTORNO (los nombres, nunca los valores: aquí no va ninguno)
 *   VENTI_API_KEY · VENTI_API_SECRET · VENTI_WEBHOOK_SECRET · VENTI_BASE_URL
 * Igual que SESSION_SECRET, el servidor debe negarse a arrancar en producción
 * con VentiStatus 'CONFIGURED' y alguna de ellas vacía.
 */

export const VentiStatus = 'NOT_CONFIGURED';

export function ventiConfigured() {
  return VentiStatus === 'CONFIGURED';
}

const PENDIENTE = 'Pasarela de pago Venti no configurada. Integración pendiente.';

export function createPayment() {
  throw new Error(PENDIENTE);
}

export function checkPayment() {
  throw new Error(PENDIENTE);
}

export function refundPayment() {
  throw new Error(PENDIENTE);
}
