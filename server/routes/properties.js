import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireAuth, requireOwner } from '../middleware/auth.js';

const router = Router();
const PAGE_SIZE = 12;

const VALID_TYPES = ['departamento', 'casa', 'pieza', 'estudio'];
const VALID_COMUNAS = [
  'Santiago', 'Providencia', 'Las Condes', 'Ñuñoa', 'La Florida',
  'Macul', 'San Miguel', 'Maipú', 'Puente Alto', 'La Reina',
  'Vitacura', 'Lo Barnechea', 'Peñalolén', 'Recoleta', 'Independencia',
  'Estación Central', 'San Joaquín', 'La Cisterna', 'San Bernardo',
  'Huechuraba', 'Quilicura', 'Cerrillos', 'Lo Prado', 'Quinta Normal'
];

router.get('/', async (req, res) => {
  try {
    const { comuna, tipo, precioMax, piezas, page = '1' } = req.query;
    const where = { available: true };

    if (comuna) where.comuna = comuna;
    if (tipo) where.type = tipo;
    if (precioMax && Number(precioMax) > 0) where.price = { lte: Number(precioMax) };
    if (piezas && Number(piezas) > 0) where.rooms = { gte: Number(piezas) };

    const skip = (Math.max(1, Number(page)) - 1) * PAGE_SIZE;

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        include: { owner: { select: { name: true, verified: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: PAGE_SIZE
      }),
      prisma.property.count({ where })
    ]);

    const items = properties.map(p => ({
      ...p,
      photos: (() => { try { return JSON.parse(p.photos); } catch { return []; } })()
    }));

    res.json({
      items,
      total,
      page: Number(page),
      pages: Math.ceil(total / PAGE_SIZE)
    });
  } catch (err) {
    console.error('List properties error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: Number(req.params.id) },
      include: { owner: { select: { name: true, verified: true } } }
    });

    if (!property) {
      return res.status(404).json({ error: 'Propiedad no encontrada' });
    }

    res.json({ ...property, photos: JSON.parse(property.photos) });
  } catch (err) {
    console.error('Get property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/', requireOwner, async (req, res) => {
  try {
    const { title, address, comuna, type, price, rooms, bathrooms, area, description, lat, lng } = req.body;

    if (!title || !address || !comuna || !type || !price || !rooms || bathrooms == null) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    if (typeof title !== 'string' || title.length > 200) {
      return res.status(400).json({ error: 'Título inválido (máx 200 caracteres)' });
    }
    if (typeof address !== 'string' || address.length > 300) {
      return res.status(400).json({ error: 'Dirección inválida (máx 300 caracteres)' });
    }
    if (!VALID_COMUNAS.includes(comuna)) {
      return res.status(400).json({ error: 'Comuna no válida' });
    }
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ error: 'Tipo debe ser: ' + VALID_TYPES.join(', ') });
    }
    if (!Number.isFinite(Number(price)) || Number(price) <= 0 || Number(price) > 50000000) {
      return res.status(400).json({ error: 'Precio debe ser positivo y razonable' });
    }
    if (!Number.isInteger(Number(rooms)) || Number(rooms) < 1 || Number(rooms) > 20) {
      return res.status(400).json({ error: 'Piezas debe ser entero entre 1 y 20' });
    }
    if (description && (typeof description !== 'string' || description.length > 2000)) {
      return res.status(400).json({ error: 'Descripción máx 2000 caracteres' });
    }

    const property = await prisma.property.create({
      data: {
        title, address, comuna, type,
        price: Number(price),
        rooms: Number(rooms),
        bathrooms: Number(bathrooms),
        area: area ? Number(area) : null,
        description: description || null,
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
        ownerId: req.session.userId
      }
    });

    res.status(201).json({ ...property, photos: JSON.parse(property.photos) });
  } catch (err) {
    console.error('Create property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.put('/:id', requireOwner, async (req, res) => {
  try {
    const property = await prisma.property.findUnique({ where: { id: Number(req.params.id) } });
    if (!property) return res.status(404).json({ error: 'No encontrada' });
    if (property.ownerId !== req.session.userId) return res.status(403).json({ error: 'No autorizado' });

    const { title, address, comuna, type, price, rooms, bathrooms, area, description, available, lat, lng } = req.body;

    const updated = await prisma.property.update({
      where: { id: property.id },
      data: {
        ...(title && { title }),
        ...(address && { address }),
        ...(comuna && { comuna }),
        ...(type && { type }),
        ...(price && { price: Number(price) }),
        ...(rooms && { rooms: Number(rooms) }),
        ...(bathrooms != null && { bathrooms: Number(bathrooms) }),
        ...(area !== undefined && { area: area ? Number(area) : null }),
        ...(description !== undefined && { description }),
        ...(available !== undefined && { available }),
        ...(lat !== undefined && { lat: lat ? Number(lat) : null }),
        ...(lng !== undefined && { lng: lng ? Number(lng) : null })
      }
    });

    res.json({ ...updated, photos: JSON.parse(updated.photos) });
  } catch (err) {
    console.error('Update property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.delete('/:id', requireOwner, async (req, res) => {
  try {
    const property = await prisma.property.findUnique({ where: { id: Number(req.params.id) } });
    if (!property) return res.status(404).json({ error: 'No encontrada' });
    if (property.ownerId !== req.session.userId) return res.status(403).json({ error: 'No autorizado' });

    await prisma.property.delete({ where: { id: property.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
