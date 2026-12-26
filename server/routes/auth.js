import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import prisma from '../lib/prisma.js';
import { requireAuth, ROLE_MAP } from '../middleware/auth.js';
import { normalizarRut, rutValido } from '../lib/cotejo-identidad.js';
import config from '../lib/config.js';

const router = Router();
const SALT_ROUNDS = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// In-memory token store for password reset.
// TODO pre-produccion: move to DB table (PasswordResetToken) or Redis with TTL.
const resetTokens = new Map();
const RESET_TOKEN_TTL = 60 * 60 * 1000; // 1 hour

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role } = req.body;

    if (!email || !password || !name || !role) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    if (typeof password !== 'string') {
      return res.status(400).json({ error: 'Contraseña inválida' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Email inválido' });
    }
    const canonicalRole = ROLE_MAP[role];
    if (!canonicalRole) {
      return res.status(400).json({ error: 'Rol inválido' });
    }
    /* Comparación de tiempo constante: el código viaja en cada intento de
       registro y el limitador deja pasar veinte cada cuarto de hora. */
    if (config.codigoDeInvitacion) {
      const dado = Buffer.from(String(req.body.invitacion || ''));
      const bueno = Buffer.from(config.codigoDeInvitacion);
      const coincide = dado.length === bueno.length && crypto.timingSafeEqual(dado, bueno);
      if (!coincide) {
        return res.status(403).json({ error: 'Este sitio necesita un código de invitación para crear cuenta' });
      }
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Contraseña debe tener al menos 8 caracteres' });
    }

    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) {
      return res.status(409).json({ error: 'Email ya registrado' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { email: normalizedEmail, passwordHash, name: String(name).trim(), role: canonicalRole, roles: JSON.stringify([canonicalRole]) }
    });

    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Error interno' });
      /* La cookie CSRF no se rotaba: en un equipo compartido, el token del
         usuario anterior seguia sirviendo para el nuevo. csrfToken la vuelve
         a emitir en la siguiente peticion. */
      res.clearCookie('lofti-csrf');
      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.authAt = Date.now();

      res.status(201).json({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        verified: user.verified,
        emailVerification: config.features.EMAIL_NOTIFICATIONS_ENABLED
          ? 'sent'
          : 'NOT_CONFIGURED'
      });
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña requeridos' });
    }

    const user = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Error interno' });
      /* La cookie CSRF no se rotaba: en un equipo compartido, el token del
         usuario anterior seguia sirviendo para el nuevo. csrfToken la vuelve
         a emitir en la siguiente peticion. */
      res.clearCookie('lofti-csrf');
      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.authAt = Date.now();
      res.json({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        verified: user.verified
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Error al cerrar sesión' });
    }
    res.clearCookie(config.session.name);
    res.json({ ok: true });
  });
});

router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { id: true, email: true, name: true, role: true, roles: true, verified: true, phone: true, rut: true, createdAt: true }
    });

    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    var rolesList = [];
    try { rolesList = JSON.parse(user.roles || '[]'); } catch(e) {}
    if (!Array.isArray(rolesList) || rolesList.length === 0) rolesList = [user.role];

    res.json({ ...user, roles: rolesList });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/**
 * Guardar el RUT del titular de la cuenta.
 *
 * Se escribe una vez. Una cuenta que ya lo tiene no lo cambia desde aquí, y
 * la razón es el cotejo del Conservador: si el RUT se pudiera reescribir en
 * cualquier momento, bastaría con teclear el del documento justo antes de
 * subirlo y el cotejo no probaría nada. Guardado de antemano, el documento
 * tiene que coincidir con lo que la cuenta ya decía.
 *
 * Esto no convierte el RUT en verificado: nadie ha comprobado todavía que sea
 * el de quien lo escribe. Lo que hace es fijarlo antes de que exista un
 * documento con el que compararlo, que es lo que le da sentido al cotejo. La
 * verificación de identidad sigue pendiente.
 */
router.post('/rut', requireAuth, async (req, res) => {
  const { rut } = req.body || {};
  if (!rut) return res.status(400).json({ error: 'Falta el RUT' });
  if (typeof rut !== 'string' || rut.length > 20) {
    return res.status(400).json({ error: 'RUT inválido' });
  }
  /* El dígito verificador se comprueba aquí y no solo en el navegador: un RUT
     mal tecleado y guardado es un cotejo que fallará siempre sin que su dueño
     entienda por qué, y encima no se puede corregir sin soporte. */
  if (!rutValido(rut)) {
    return res.status(400).json({ error: 'El RUT no es válido: revisa el dígito verificador' });
  }

  try {
    const actual = await prisma.user.findUnique({
      where: { id: req.userId }, select: { rut: true }
    });
    if (actual && actual.rut) {
      return res.status(409).json({
        error: 'Tu cuenta ya tiene un RUT registrado. Para cambiarlo, escribe a soporte.'
      });
    }

    const user = await prisma.user.update({
      where: { id: req.userId },
      data: { rut: normalizarRut(rut) },
      select: { rut: true }
    });
    res.json({ rut: user.rut });
  } catch (err) {
    /* P2002 es el índice único: otra cuenta lo tiene. No se dice cuál ni de
       quién, o la ruta se convierte en un buscador de RUT. */
    if (err && err.code === 'P2002') {
      return res.status(409).json({ error: 'Ese RUT ya está registrado en otra cuenta' });
    }
    /* Sin volcar el error: su mensaje puede arrastrar el valor, que es dato
       personal. */
    console.error('Guardar RUT: error al escribir');
    res.status(500).json({ error: 'Error interno' });
  }
});

// Add role to current user (e.g., tenant becomes also owner)
router.post('/add-role', requireAuth, async (req, res) => {
  try {
    var { role } = req.body;
    var canonicalRole = ROLE_MAP[role];
    if (!canonicalRole) return res.status(400).json({ error: 'Rol inválido' });

    var user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { roles: true, role: true }
    });
    if (!user) return res.status(401).json({ error: 'No autenticado' });

    var rolesList = [];
    try { rolesList = JSON.parse(user.roles || '[]'); } catch(e) {}
    if (!Array.isArray(rolesList) || rolesList.length === 0) rolesList = [user.role];

    if (rolesList.includes(canonicalRole)) {
      return res.json({ roles: rolesList, message: 'Rol ya asignado' });
    }

    rolesList.push(canonicalRole);
    await prisma.user.update({
      where: { id: req.session.userId },
      data: { roles: JSON.stringify(rolesList) }
    });

    res.json({ roles: rolesList });
  } catch (err) {
    console.error('Add role error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// §20: Password change (authenticated)
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Contraseña actual y nueva requeridas' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Nueva contraseña debe tener al menos 8 caracteres' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.session.userId } });
    if (!user) return res.status(401).json({ error: 'No autenticado' });

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, passwordChangedAt: new Date() }
    });

    req.session.destroy(() => {});
    res.clearCookie(config.session.name);
    res.json({ ok: true, message: 'Contraseña actualizada. Inicia sesión nuevamente.' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// §20: Password reset request — generates token, returns it in response.
// TODO pre-produccion: send token via email instead of returning it.
router.post('/request-reset', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email requerido' });

    // Always return same response to prevent email enumeration
    const genericResponse = { ok: true, message: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña.' };

    const user = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
    if (!user) return res.json(genericResponse);

    /* Una misma pasada barre los caducados y el token anterior de esta
       persona: un token vivo por cuenta, y el nuevo reemplaza al viejo.

       Antes había un tope global de 1000. Con el mapa lleno, cualquier otra
       persona que pidiera recuperar su clave recibía un 200 diciendo
       «recibirás instrucciones» y no se emitía ningún token: una denegación
       silenciosa de la recuperación de cuenta para toda la plataforma, con
       una respuesta que afirmaba lo contrario. Y el mapa no se vaciaba solo,
       porque la purga solo corre dentro de una petición. Indexando por
       persona, el mapa no puede pasar del número de cuentas y el tope sobra. */
    const now = Date.now();
    for (const [k, v] of resetTokens) {
      if (v.expires < now || v.userId === user.id) resetTokens.delete(k);
    }

    const token = crypto.randomBytes(32).toString('hex');
    resetTokens.set(token, { userId: user.id, issuedAt: now, expires: now + RESET_TOKEN_TTL });

    res.json(genericResponse);
  } catch (err) {
    console.error('Request reset error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// §20: Password reset with token
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token y nueva contraseña requeridos' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Contraseña debe tener al menos 8 caracteres' });
    }

    const entry = resetTokens.get(token);
    if (!entry || entry.expires < Date.now()) {
      resetTokens.delete(token);
      return res.status(400).json({ error: 'Token inválido o expirado' });
    }

    /* Un token emitido antes del último cambio de contraseña ya no vale.
       Sin esto, quien pidió un enlace de recuperación y luego cambió la clave
       por su cuenta dejaba vivo un token que seguía abriendo la cuenta. */
    const user = await prisma.user.findUnique({
      where: { id: entry.userId },
      select: { passwordChangedAt: true }
    });
    if (!user) {
      resetTokens.delete(token);
      return res.status(400).json({ error: 'Token inválido o expirado' });
    }
    if (user.passwordChangedAt && user.passwordChangedAt.getTime() > entry.issuedAt) {
      resetTokens.delete(token);
      return res.status(400).json({ error: 'Token inválido o expirado' });
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.user.update({
      where: { id: entry.userId },
      data: { passwordHash, passwordChangedAt: new Date() }
    });

    resetTokens.delete(token);
    res.json({ ok: true, message: 'Contraseña restablecida. Inicia sesión con tu nueva contraseña.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
