/**
 * §83 · Firma electrónica del contrato. NO CONFIGURADA.
 *
 * Esto es el hueco, no la integración. Mientras diga NOT_CONFIGURED, ningún
 * contrato de Lofti está firmado: `pending_signature -> signed` está cerrado
 * en server/routes/contracts.js y la ruta responde con `signatureProvider`
 * para que la interfaz no prometa una firma que no ocurre.
 * `config.features.ELECTRONIC_SIGNATURE_ENABLED` la mantiene apagada.
 *
 * FIRMA ELECTRÓNICA Y NOTARÍA NO SON LO MISMO
 * La ley 19.799 distingue firma electrónica simple de firma electrónica
 * avanzada, que exige proveedor acreditado. La ley 18.101 no pide escritura
 * pública para arrendar un inmueble urbano, pero sí la pide el procedimiento
 * monitorio de cobro: un contrato sin firma ante notario o sin firma avanzada
 * no sirve de título para desalojar. Esa diferencia la decide la revisión
 * jurídica, no este módulo, y de ella depende si hace falta un proveedor de
 * firma avanzada, una notaría con firma remota, o las dos cosas.
 *
 * LO QUE NO SE PUEDE HACER AQUÍ, por decisión del proyecto
 * - Nunca simular la firma, ni darla por hecha tras unos segundos.
 * - Nunca firmar desde el navegador. Un clic puede pedir la firma; no es la
 *   firma. El estado del contrato lo cambia este módulo o no lo cambia nadie.
 * - Nunca firmar en nombre de una de las partes, ni de las dos.
 * - Lofti no es parte del contrato de arriendo: firman el propietario y el
 *   arrendatario. Lofti documenta, no suscribe.
 * - Los modelos de documento del sitio son referenciales, no asesoría legal,
 *   y eso no cambia porque se conecte un proveedor.
 *
 * QUÉ FALTA ANTES DE ESCRIBIR UNA LÍNEA DE INTEGRACIÓN
 * 1. La revisión jurídica pendiente, que decide simple, avanzada o notarial.
 * 2. Proveedor acreditado contratado, con su certificado vigente.
 * 3. Dónde se guarda el documento firmado y por cuánto tiempo. Un contrato
 *    firmado sobrevive al contrato de arriendo y a la cuenta de quien lo
 *    firmó: eso es una decisión de conservación, no un detalle técnico.
 * 4. El acta: qué consta de cada firma (quién, cuándo, desde dónde, con qué
 *    método), porque es lo que vale si algún día hay que probarla.
 *
 * CONTRATO QUE DEBE CUMPLIR LA IMPLEMENTACIÓN
 *
 * requestSignature({ contractId, documentSha256, signers, level })
 *   contractId      entero. El contrato debe estar en `pending_signature`.
 *   documentSha256  hash del PDF exacto que se firma, calculado por el
 *                   servidor. Lo que se firma es ese documento y no otro: sin
 *                   el hash no hay forma de probar cuál fue.
 *   signers         [{ userId, role: 'tenant'|'owner', email, rut }], los dos.
 *                   Sus facultades se comprueban antes con partes.js: quien
 *                   tiene su participación revocada no firma.
 *   level           'simple' | 'avanzada' | 'notarial'.
 *   devuelve  { envelopeId, status: 'pending', signerUrls: [{ userId, url }],
 *              expiresAtIso }
 *
 * verifySignature({ envelopeId })
 *   devuelve  { status: 'pending'|'partial'|'completed'|'declined'|'expired',
 *              signatures: [{ userId, signedAtIso, method, ip, certSerial }],
 *              documentSha256, signedDocumentUrl, rawStatus }
 *   Única fuente del estado. Antes de pasar el contrato a `signed`, quien la
 *   llame comprueba tres cosas: que están las dos firmas, que cada una
 *   corresponde a una parte vigente, y que `documentSha256` es el mismo que se
 *   envió a firmar. Si el hash cambió, se firmó otro documento.
 *
 * EL WEBHOOK, QUE TODAVÍA NO EXISTE
 * Verificar la firma del proveedor antes de leer el cuerpo, descartar eventos
 * repetidos y recién entonces escribir. Igual que el de Venti.
 *
 * VARIABLES DE ENTORNO (los nombres, nunca los valores: aquí no va ninguno)
 *   SIGNATURE_API_KEY · SIGNATURE_BASE_URL · SIGNATURE_WEBHOOK_SECRET
 */

export const SignatureStatus = 'NOT_CONFIGURED';

export function signatureConfigured() {
  return SignatureStatus === 'CONFIGURED';
}

const PENDIENTE = 'Firma electrónica no configurada. Requiere proveedor certificado (Ley 19.799).';

export function requestSignature(/* { contractId, documentSha256, signers, level } */) {
  throw new Error(PENDIENTE);
}

export function verifySignature(/* { envelopeId } */) {
  throw new Error(PENDIENTE);
}
