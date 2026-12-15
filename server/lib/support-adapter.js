/**
 * Mesa de ayuda. No hay proveedor contratado.
 *
 * Mientras esto diga NOT_CONFIGURED, Lofti no puede recibir una consulta
 * privada: no hay nadie al otro lado. Por eso la interfaz no ofrece abrir un
 * caso privado real ni muestra «Recibido por Lofti», que prometería una
 * recepción que no ocurre. Lo que sí funciona es el caso compartido con la
 * contraparte, que no necesita mesa de ayuda.
 *
 * La copia del navegador está en js/ayuda.js: el sitio es estático y no puede
 * importar este módulo. Si algún día se conecta un proveedor, hay que cambiar
 * las dos.
 */
export const SupportStatus = 'NOT_CONFIGURED';

export function supportConfigured() {
  return SupportStatus === 'CONFIGURED';
}

export function supportUnavailable() {
  return {
    status: SupportStatus,
    message: 'Mesa de ayuda pendiente de contratar. Lofti no recibe consultas privadas todavía.'
  };
}
