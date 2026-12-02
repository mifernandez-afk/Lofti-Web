// §83: Electronic signature adapter — NOT_CONFIGURED.
// Requires certified provider per Chilean Ley 19.799.

export const SignatureStatus = 'NOT_CONFIGURED';

export function requestSignature() {
  throw new Error('Firma electrónica no configurada. Requiere proveedor certificado (Ley 19.799).');
}

export function verifySignature() {
  throw new Error('Firma electrónica no configurada. Requiere proveedor certificado (Ley 19.799).');
}
