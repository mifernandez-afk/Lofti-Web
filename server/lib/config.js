// Environment configuration — single source of truth for all server settings.
// Valid environments: development, test, staging, production.
// Demo data exists only in browser JS and never enters the server pipeline.

const VALID_ENVS = ['development', 'test', 'staging', 'production'];

/* Sin valor por defecto. Antes era `process.env.NODE_ENV || 'development'`, y
   como nada en el repositorio exporta la variable, un despliegue que la
   olvidara arrancaba en desarrollo: cookie sin secure, secreto de sesión
   inventado en el código, trazas de pila en las respuestas. Una omisión no
   debe ser la opción insegura; ahora no arranca y el error dice qué falta. */
const NODE_ENV = process.env.NODE_ENV;
if (!NODE_ENV) {
  console.error(`NODE_ENV is required. Set it to one of: ${VALID_ENVS.join(', ')}`);
  process.exit(1);
}
if (!VALID_ENVS.includes(NODE_ENV)) {
  console.error(`Invalid NODE_ENV "${NODE_ENV}". Must be one of: ${VALID_ENVS.join(', ')}`);
  process.exit(1);
}

const config = {
  env: NODE_ENV,
  isProd: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  isStaging: NODE_ENV === 'staging',
  isDev: NODE_ENV === 'development',

  port: Number(process.env.PORT) || 3000,

  sessionSecret: process.env.SESSION_SECRET || null,

  /* Código compartido para poder crear cuenta. Vacío, el registro queda
     abierto, que es lo que corresponde en una máquina de desarrollo. Puesto,
     hace falta para registrarse: es lo mínimo en un sitio con dirección
     pública donde lo primero que sube alguien es su cédula y su RUT. No es
     autenticación, es un cerrojo para que no entre quien pasaba por ahí. */
  codigoDeInvitacion: process.env.CODIGO_DE_INVITACION || null,

  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:3000,http://127.0.0.1:8081').split(','),

  /* Cuántos proxies hay delante, para que req.ip sea la dirección real y no la
     que escriba quien llama. Antes se ponía a 1 por el solo hecho de ser
     producción, lo que da por supuesta una topología que el repositorio no
     conoce: si no hay un proxy que reescriba X-Forwarded-For, cualquiera puede
     inventarse una dirección y repartir sus intentos de contraseña entre mil
     cubos del limitador. Sin TRUSTED_PROXIES se confía en nadie. */
  trustProxy: process.env.TRUSTED_PROXIES
    ? (/^\d+$/.test(process.env.TRUSTED_PROXIES)
        ? Number(process.env.TRUSTED_PROXIES)
        : process.env.TRUSTED_PROXIES)
    : false,

  session: {
    name: 'lofti.sid',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },

  rateLimit: {
    auth: { windowMs: 15 * 60 * 1000, max: 20 },
    api: { max: 100 },
  },

  // Feature flags — server-controlled, all false until provider is integrated
  features: {
    PAYMENTS_ENABLED: process.env.FEATURE_PAYMENTS === 'true',
    IDENTITY_VERIFICATION_ENABLED: process.env.FEATURE_IDENTITY === 'true',
    ELECTRONIC_SIGNATURE_ENABLED: process.env.FEATURE_SIGNATURE === 'true',
    EMAIL_NOTIFICATIONS_ENABLED: process.env.FEATURE_EMAIL === 'true',
    SMS_NOTIFICATIONS_ENABLED: process.env.FEATURE_SMS === 'true',
    CLOUD_STORAGE_ENABLED: process.env.FEATURE_STORAGE === 'true',
    GEOCODING_ENABLED: process.env.FEATURE_GEOCODING === 'true',
  },

  /* Verificación de certificados del Conservador de Bienes Raíces.
     Ver server/lib/cbr-documento.js: una firma válida prueba integridad, no
     quién firmó. Lo que prueba al firmante es la cadena hasta una entidad
     acreditada ante el Ministerio de Economía. */
  cbr: {
    /* Antigüedad máxima que Lofti acepta, en días, medida desde la emisión
       del documento hasta el momento en que el dueño lo sube. Es regla de
       negocio, no criptográfica: una copia auténtica de hace dos meses puede
       nombrar a alguien que ya vendió. 30 es lo que registro.html le promete
       al dueño; si cambia aquí, hay que cambiar ese texto también.

       Distinto del vencimiento, que lo declara el propio documento: el
       Conservador lo deja verificable en su sitio 90 días desde la emisión, y
       pasado ese plazo no hay con qué confirmarlo. Ese plazo se lee del PDF,
       no se configura. */
    diasDeAntiguedad: Number(process.env.CBR_DIAS_ANTIGUEDAD) > 0
      ? Number(process.env.CBR_DIAS_ANTIGUEDAD)
      : 30,

    /* Certificados raíz de las entidades acreditadas, en PEM, separados por
       coma. Mientras esté vacío, NINGÚN documento sale acreditado. Es lo que
       corresponde configurar; lo de abajo es un parche. */
    raicesAcreditadas: (process.env.CBR_RAICES_ACREDITADAS || '')
      .split(',').map((s) => s.trim()).filter(Boolean),

    /* Huellas SHA-256 de certificados de firmante aceptados a dedo, decisión
       de la dueña del proyecto para desbloquear la revisión de documentos sin
       descargar nada: la huella sale del certificado que el propio PDF trae
       incrustado. Acepta cualquier documento firmado con ese certificado
       exacto. Una copia alterada no pasa, porque la firma se rompe antes de
       llegar a la lista, y un certificado distinto con el nombre y el correo
       copiados tiene otra huella.

       Lo que NO cubre, y por eso esto es un parche con fecha de caducidad:
       - Un certificado nuevo del mismo firmante, o cualquier otro abogado del
         Conservador: el documento queda en indeterminado.
       - Nada después del 20-02-2027, cuando vence el certificado de abajo.
       - La revocación. Si ese certificado se revoca mañana, la lista lo sigue
         aceptando, porque no hay con qué preguntar.
       Lo que corresponde es `raicesAcreditadas` con la raíz de la entidad
       acreditada; en cuanto esté, vaciar esta lista. */
    firmantesAceptados: (
      process.env.CBR_FIRMANTES_ACEPTADOS ||
      /* Certificado del abogado que firma las copias con vigencia del
         Conservador de Bienes Raíces de Santiago, emitido por Acepta.com G4 y
         vigente del 20-02-2026 al 20-02-2027. La huella es dato público: va
         en todos los certificados que emite el Conservador. */
      '68:8F:93:5B:B5:10:20:B0:80:42:85:13:70:D4:F7:5E:3C:0C:CE:DE:E2:F7:BB:68:8B:3D:98:1D:64:E7:FB:A7'
    ).split(',').map((s) => s.replace(/[:\s]/g, '').toUpperCase()).filter(Boolean),
  },
};

if ((config.isProd || config.isStaging) && !config.sessionSecret) {
  console.error('SESSION_SECRET required in production/staging. Set it in .env');
  process.exit(1);
}

if (config.isDev && !config.sessionSecret) {
  config.sessionSecret = 'lofti-dev-secret-not-for-production';
}

if (config.isTest && !config.sessionSecret) {
  config.sessionSecret = 'lofti-test-secret';
}

export default config;
