// SMS delivery adapter — NOT_CONFIGURED.
// Requires SMS provider (e.g. Twilio, Vonage) for Chilean mobile numbers (+56 9).

export const SmsStatus = 'NOT_CONFIGURED';

export function sendSms(/* { to, body } */) {
  throw new Error('Servicio de SMS no configurado. Integración pendiente.');
}
