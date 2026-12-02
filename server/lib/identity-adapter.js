// Identity verification adapter — NOT_CONFIGURED.
// Real integration requires certified provider for Chilean RUT/CI verification.

export const IdentityStatus = 'NOT_CONFIGURED';

export function requestVerification(/* userId, documentType, documentData */) {
  throw new Error('Verificación de identidad no configurada. Integración pendiente.');
}

export function checkVerification(/* verificationId */) {
  throw new Error('Verificación de identidad no configurada. Integración pendiente.');
}
