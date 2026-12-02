import prisma from '../lib/prisma.js';

// §22: Auth middleware verifies identity from session, role from DB.
// localStorage gate is demo-only — backend always checks server-side.

// Maps frontend vocabulary to canonical backend roles.
export const ROLE_MAP = {
  inquilino: 'arrendatario',
  arrendatario: 'arrendatario',
  propietario: 'dueño',
  dueño: 'dueño'
};

export function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  if (!req.session.authAt) {
    next();
    return;
  }
  prisma.user.findUnique({
    where: { id: req.session.userId },
    select: { passwordChangedAt: true }
  }).then((user) => {
    if (user && user.passwordChangedAt && user.passwordChangedAt.getTime() > req.session.authAt) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Sesión expirada. Inicia sesión nuevamente.' });
    }
    next();
  }).catch(() => next());
}

export function requireRole(...roles) {
  return async (req, res, next) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: 'No autenticado' });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: req.session.userId },
        select: { role: true }
      });

      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: 'Usuario no encontrado' });
      }

      if (!roles.includes(user.role)) {
        return res.status(403).json({ error: 'No tienes permiso para esta acción' });
      }

      req.userRole = user.role;
      next();
    } catch (err) {
      console.error('Role check error:', err);
      res.status(500).json({ error: 'Error interno' });
    }
  };
}

// Backwards-compatible alias: checks role from DB, not session.
export function requireOwner(req, res, next) {
  return requireRole('dueño')(req, res, next);
}
