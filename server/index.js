import express from 'express';
import session from 'express-session';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import config from './lib/config.js';
import { csrfToken, csrfProtection } from './middleware/csrf.js';
import authRoutes from './routes/auth.js';
import propertyRoutes from './routes/properties.js';
import negotiationRoutes from './routes/negotiations.js';
import contractRoutes from './routes/contracts.js';
import terminationRoutes from './routes/terminaciones.js';
import paymentRoutes from './routes/payments.js';
import applicationRoutes from './routes/applications.js';
import visitRoutes from './routes/visits.js';
import conversationRoutes from './routes/conversations.js';
import notificationRoutes from './routes/notifications.js';
import uploadRoutes from './routes/uploads.js';
import titularidadRoutes from './routes/titularidad.js';
import { VentiStatus } from './lib/venti-adapter.js';
import { SignatureStatus } from './lib/signature-adapter.js';
import { IdentityStatus } from './lib/identity-adapter.js';
import { EmailStatus } from './lib/email-adapter.js';
import { SmsStatus } from './lib/sms-adapter.js';
import { StorageStatus } from './lib/storage-adapter.js';
import { GeocodingStatus } from './lib/geocoding-adapter.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

/* Va por topología declarada, no por nombre de entorno. Ver config.trustProxy:
   confiar en un proxy que no existe convierte X-Forwarded-For en un campo que
   escribe quien llama, y con él la clave del limitador de intentos. */
app.set('trust proxy', config.trustProxy);

app.use(express.json({ limit: '1mb' }));
app.use(cors({
  origin: config.corsOrigins,
  credentials: true
}));

app.use(session({
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  name: config.session.name,
  cookie: {
    httpOnly: true,
    secure: config.isProd || config.isStaging,
    sameSite: 'lax',
    maxAge: config.session.maxAge
  }
}));

app.use(csrfToken);
app.use('/api', csrfProtection);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.rateLimit.api?.max || 100,
  message: { error: 'Demasiadas solicitudes. Intenta en un momento.' }
});
app.use('/api', apiLimiter);

const authLimiter = rateLimit({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  message: { error: 'Demasiados intentos. Espera 15 minutos.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/request-reset', authLimiter);
app.use('/api/auth/reset-password', authLimiter);

// §17: Allowlist — only serve known public directories and HTML pages.
/* Lista blanca de lo que el servidor sirve como fichero. Le faltaban
   `fonts/`, `vendor/` y `map/`: las tres existen en el repositorio y Vercel
   las sirve, así que en producción el sitio se ve entero y contra este
   servidor salían tipografías en 404 y el mapa sin teselas. Lo mismo con
   cinco páginas que el sitio enlaza. Quedan fuera `entrar.html` y
   `lab-tipografia.html`, que no se enlazan desde ninguna parte. */
const ALLOWED_PATH = /^\/($|index\.html$|puerta\.html$|como-funciona\.html$|companeros\.html$|contratos\.html$|dashboard\.html$|demo\.html$|guardados\.html$|historial-pagos\.html$|invitar\.html$|mensajes\.html$|negociacion\.html$|notificaciones\.html$|perfil\.html$|precios\.html$|preguntas\.html$|propiedad\.html$|publicar\.html$|registro\.html$|reportar\.html$|respaldo\.html$|reviews\.html$|subir-fotos\.html$|vivienda\.html$|terminos\.html$|privacidad\.html$|404\.html$|ayuda\.html$|estado-inmueble\.html$|garantia\.html$|pago-rechazado\.html$|styles\.css$|css\/|js\/|img\/|iconos\/|fonts\/|vendor\/|map\/)/i;
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  if (!ALLOWED_PATH.test(req.path)) return res.status(404).end();
  if (/\.\./.test(decodeURIComponent(req.path))) return res.status(400).end();
  next();
});
app.use(express.static(join(__dirname, '..'), {
  index: 'index.html',
  dotfiles: 'deny'
}));

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/negotiations', negotiationRoutes);
app.use('/api/contracts', contractRoutes);
/* Las rutas de término cuelgan de /api porque cubren dos recursos:
   /api/contracts/:id/termination y /api/terminations/:id/transition. Van
   después de contractRoutes para no taparle ninguna ruta. */
app.use('/api', terminationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/titularidad', titularidadRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/api/providers', (_req, res) => {
  res.json({
    payments: { provider: 'Venti', status: VentiStatus },
    signature: { provider: 'Pending', status: SignatureStatus },
    identity: { provider: 'Pending', status: IdentityStatus },
    email: { provider: 'Pending', status: EmailStatus },
    sms: { provider: 'Pending', status: SmsStatus },
    storage: { provider: 'Pending', status: StorageStatus },
    geocoding: { provider: 'Pending', status: GeocodingStatus },
  });
});

app.get('/api/features', (_req, res) => {
  res.json(config.features);
});

/* Manejador de errores final, con los cuatro argumentos que Express exige para
   reconocerlo como tal. Sin él, un fallo no capturado en una ruta cae en el
   manejador por defecto de Express, que responde con la traza de pila siempre
   que el entorno no sea 'production' —y qué entorno es se decidía por una
   variable que nadie exportaba—. Esto no depende del nombre del entorno: la
   traza va al registro del servidor y al cliente le llega un 500 genérico. */
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[error]', err && err.stack ? err.stack : err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(config.port, () => {
  console.log(`Lofti server [${config.env}] running on http://localhost:${config.port}`);
});
