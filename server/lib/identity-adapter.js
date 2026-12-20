/**
 * Verificación de identidad (KYC). NO CONFIGURADA.
 *
 * Esto es el hueco, no la integración. Mientras diga NOT_CONFIGURED, nadie en
 * Lofti está verificado: ninguna pantalla puede mostrar un sello de identidad
 * comprobada, y ninguna decisión del servidor puede apoyarse en uno.
 * `config.features.IDENTITY_VERIFICATION_ENABLED` la mantiene apagada.
 *
 * LO QUE NO SE PUEDE HACER AQUÍ, por decisión del proyecto
 * - Nunca simular la verificación, ni «aprobarla» tras unos segundos. El
 *   estado lo da el proveedor o no lo da nadie.
 * - Nunca marcar a alguien como verificado desde el navegador. El cliente
 *   puede iniciar el trámite; no puede declarar su resultado.
 * - Nunca pedir la clave del SII, ni claves bancarias, ni CVV, ni el número
 *   completo de una tarjeta. Nada de eso verifica una identidad.
 * - Nunca guardar la imagen de la cédula en este servidor. Se guarda el
 *   resultado y la referencia del proveedor, no el documento.
 *
 * QUÉ FALTA ANTES DE ESCRIBIR UNA LÍNEA DE INTEGRACIÓN
 * 1. Proveedor contratado que verifique RUT y cédula chilenas contra el
 *    Registro Civil, con su acuerdo de tratamiento de datos firmado.
 * 2. La base legal de ese tratamiento, por escrito, bajo las leyes 21.719 y
 *    19.628: qué dato se trata, para qué, cuánto se conserva y quién lo
 *    recibe. privacidad.html promete hoy plazos que el código no cumple.
 * 3. Cómo se borra. Hoy el servidor tiene un solo router.delete en total y
 *    ninguna ruta de baja de cuenta: si se empieza a guardar identidad
 *    verificada, hace falta la ruta que la borre antes, no después.
 * 4. Qué pasa con quien no puede verificarse. La ley 20.609 no permite que un
 *    rechazo del proveedor se convierta en un portazo sin recurso.
 *
 * CONTRATO QUE DEBE CUMPLIR LA IMPLEMENTACIÓN
 *
 * requestVerification({ userId, documentType, documentNumber, redirectUrl })
 *   userId          entero, de la sesión del servidor, nunca de req.body.
 *   documentType    'cedula' | 'pasaporte'.
 *   documentNumber  RUT o pasaporte en texto, validado antes (dígito
 *                   verificador incluido). No se registra en los logs.
 *   redirectUrl     a dónde vuelve la persona. Lista blanca de orígenes
 *                   propios: un redirect abierto aquí es una fuga de sesión.
 *   devuelve  { verificationId, status: 'pending', hostedUrl, expiresAtIso }
 *   `hostedUrl` es la página del proveedor donde se hace el trámite. La
 *   fotografía del documento va ahí, no a Lofti.
 *
 * checkVerification({ verificationId })
 *   devuelve  { status: 'pending'|'verified'|'rejected'|'expired',
 *              verifiedAtIso, method, rawStatus }
 *   Única fuente del estado. Quien la llame comprueba que el
 *   `verificationId` pertenece a esa persona antes de responder.
 *
 * LO QUE SE GUARDA, Y LO QUE NO
 * Se guarda: el estado, la fecha, el método y la referencia del proveedor.
 * No se guarda: la imagen del documento, la selfie, el vídeo de prueba de
 * vida, ni el resultado biométrico intermedio.
 *
 * VARIABLES DE ENTORNO (los nombres, nunca los valores: aquí no va ninguno)
 *   IDENTITY_API_KEY · IDENTITY_BASE_URL · IDENTITY_WEBHOOK_SECRET
 */

export const IdentityStatus = 'NOT_CONFIGURED';

export function identityConfigured() {
  return IdentityStatus === 'CONFIGURED';
}

const PENDIENTE = 'Verificación de identidad no configurada. Integración pendiente.';

export function requestVerification(/* { userId, documentType, documentNumber, redirectUrl } */) {
  throw new Error(PENDIENTE);
}

export function checkVerification(/* { verificationId } */) {
  throw new Error(PENDIENTE);
}
