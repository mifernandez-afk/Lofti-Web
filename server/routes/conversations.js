import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { requireConversationAccess } from '../middleware/resource.js';

const router = Router();

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// POST /api/conversations — start a conversation about a property
router.post('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;
    const { propertyId, message } = req.body;
    const propId = Number(propertyId);
    if (!Number.isFinite(propId)) {
      return res.status(400).json({ error: 'ID de propiedad requerido' });
    }
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Mensaje requerido' });
    }

    /* Solo lo publicado, como GET /api/properties/:id. Sin este filtro, y como
       los id son correlativos, abrir una conversación contra un id cualquiera
       devolvía después el título, la comuna y la dirección de borradores que su
       dueño todavía no publica, porque requireConversationAccess autoriza por
       initiatorId, que lo puso el propio llamante. 404 y no 400, para no
       delatar que el borrador existe. */
    const property = await prisma.property.findFirst({
      where: { id: propId, available: true },
      select: { id: true, ownerId: true }
    });
    if (!property) return res.status(404).json({ error: 'Propiedad no encontrada' });
    if (property.ownerId === userId) {
      return res.status(400).json({ error: 'No puedes iniciar conversación sobre tu propia propiedad' });
    }

    // Unique constraint @@unique([propertyId, initiatorId]) prevents race-condition duplicates
    const existing = await prisma.conversation.findUnique({
      where: { propertyId_initiatorId: { propertyId: propId, initiatorId: userId } }
    });
    if (existing) {
      return res.status(409).json({ error: 'Ya existe una conversación', conversationId: existing.id });
    }

    let conversation;
    try {
      conversation = await prisma.conversation.create({
        data: {
          propertyId: propId,
          initiatorId: userId,
          messages: {
            create: {
              senderId: userId,
              body: String(message).slice(0, 2000)
            }
          }
        },
        include: { messages: true }
      });
    } catch (e) {
      if (e.code === 'P2002') {
        const dup = await prisma.conversation.findUnique({
          where: { propertyId_initiatorId: { propertyId: propId, initiatorId: userId } }
        });
        return res.status(409).json({ error: 'Ya existe una conversación', conversationId: dup?.id });
      }
      throw e;
    }

    await prisma.notification.create({
      data: {
        userId: property.ownerId,
        type: 'message',
        title: 'Nuevo mensaje',
        body: 'Recibiste un mensaje sobre tu propiedad.'
      }
    });

    res.status(201).json(conversation);
  } catch (err) {
    console.error('Create conversation error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/conversations — my conversations
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.userId;

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [
          { property: { ownerId: userId } },
          { initiatorId: userId }
        ]
      },
      include: {
        property: { select: { id: true, title: true, address: true, comuna: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: { id: true, name: true } } }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    const result = conversations.map(function(c) {
      var lastMsg = c.messages[0] || null;
      return {
        id: c.id,
        property: c.property,
        lastMessage: lastMsg ? { body: lastMsg.body, senderName: lastMsg.sender.name, createdAt: lastMsg.createdAt } : null,
        updatedAt: c.updatedAt
      };
    });

    res.json(result);
  } catch (err) {
    console.error('List conversations error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET /api/conversations/:id/messages — messages in a conversation
router.get('/:id/messages', requireAuth, requireConversationAccess, async (req, res) => {
  try {
    const conversationId = Number(req.params.id);
    const messages = await prisma.message.findMany({
      where: { conversationId },
      include: { sender: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' }
    });
    res.json(messages);
  } catch (err) {
    console.error('List messages error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// POST /api/conversations/:id/messages — send a message
router.post('/:id/messages', requireAuth, requireConversationAccess, async (req, res) => {
  try {
    const conversationId = Number(req.params.id);
    const userId = req.userId;
    const { body } = req.body;
    if (!body || !String(body).trim()) {
      return res.status(400).json({ error: 'Mensaje requerido' });
    }

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        body: String(body).slice(0, 2000)
      },
      include: { sender: { select: { id: true, name: true } } }
    });

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() }
    });

    // Notify the other party
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: {
        property: { select: { ownerId: true } },
        messages: { select: { senderId: true }, take: 1, orderBy: { createdAt: 'asc' } }
      }
    });
    const initiatorId = conv.messages[0]?.senderId;
    const notifyUserId = conv.property.ownerId === userId ? initiatorId : conv.property.ownerId;
    if (notifyUserId && notifyUserId !== userId) {
      await prisma.notification.create({
        data: {
          userId: notifyUserId,
          type: 'message',
          title: 'Nuevo mensaje',
          body: 'Tienes un nuevo mensaje en una conversación.'
        }
      });
    }

    res.status(201).json(message);
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
