// §87: Venti payment gateway adapter — NOT_CONFIGURED.
// Real integration blocked until Venti credentials are provided.

export const VentiStatus = 'NOT_CONFIGURED';

export function createPayment() {
  throw new Error('Pasarela de pago Venti no configurada. Integración pendiente.');
}

export function checkPayment() {
  throw new Error('Pasarela de pago Venti no configurada. Integración pendiente.');
}

export function refundPayment() {
  throw new Error('Pasarela de pago Venti no configurada. Integración pendiente.');
}
