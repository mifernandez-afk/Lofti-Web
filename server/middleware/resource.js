import prisma from '../lib/prisma.js';

// §24: Per-resource authorization middleware.
// Verifies the authenticated user owns or has access to the specific resource.

export function requirePropertyOwner(req, res, next) {
  const propertyId = Number(req.params.id);
  if (!Number.isFinite(propertyId)) {
    return res.status(400).json({ error: 'ID de propiedad inválido' });
  }

  prisma.property.findUnique({ where: { id: propertyId }, select: { ownerId: true } })
    .then((property) => {
      if (!property) return res.status(404).json({ error: 'Propiedad no encontrada' });
      if (property.ownerId !== req.session.userId) {
        return res.status(403).json({ error: 'No autorizado para esta propiedad' });
      }
      next();
    })
    .catch((err) => {
      console.error('Property ownership check error:', err);
      res.status(500).json({ error: 'Error interno' });
    });
}

export function requireApplicationAccess(req, res, next) {
  const applicationId = Number(req.params.id);
  if (!Number.isFinite(applicationId)) {
    return res.status(400).json({ error: 'ID de postulación inválido' });
  }

  prisma.application.findUnique({
    where: { id: applicationId },
    select: { tenantId: true, property: { select: { ownerId: true } } }
  })
    .then((app) => {
      if (!app) return res.status(404).json({ error: 'Postulación no encontrada' });
      const userId = req.session.userId;
      if (app.tenantId !== userId && app.property.ownerId !== userId) {
        return res.status(403).json({ error: 'No autorizado para esta postulación' });
      }
      req.applicationRole = app.tenantId === userId ? 'tenant' : 'owner';
      next();
    })
    .catch((err) => {
      console.error('Application access check error:', err);
      res.status(500).json({ error: 'Error interno' });
    });
}

export function requireConversationAccess(req, res, next) {
  const conversationId = Number(req.params.id);
  if (!Number.isFinite(conversationId)) {
    return res.status(400).json({ error: 'ID de conversación inválido' });
  }

  prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      property: { select: { ownerId: true } },
      messages: { select: { senderId: true }, take: 1, orderBy: { createdAt: 'asc' } }
    }
  })
    .then((conv) => {
      if (!conv) return res.status(404).json({ error: 'Conversación no encontrada' });
      const userId = req.session.userId;
      const initiatorId = conv.messages[0]?.senderId;
      if (conv.property.ownerId !== userId && initiatorId !== userId) {
        return res.status(403).json({ error: 'No autorizado para esta conversación' });
      }
      next();
    })
    .catch((err) => {
      console.error('Conversation access check error:', err);
      res.status(500).json({ error: 'Error interno' });
    });
}
