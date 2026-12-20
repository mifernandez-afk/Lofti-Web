import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { requireOwner } from '../middleware/auth.js';
import { requirePropertyOwner } from '../middleware/resource.js';
import { revisarFotosDeAviso, MINIMO_FOTOS } from '../../js/fotos-core.mjs';

const router = Router();
const PAGE_SIZE = 12;

const VALID_TYPES = ['departamento', 'casa', 'habitacion', 'estudio'];
const VALID_COMUNAS = [
  'Santiago', 'Providencia', 'Las Condes', 'Ñuñoa', 'La Florida',
  'Macul', 'San Miguel', 'Maipú', 'Puente Alto', 'La Reina',
  'Vitacura', 'Lo Barnechea', 'Peñalolén', 'Recoleta', 'Independencia',
  'Estación Central', 'San Joaquín', 'La Cisterna', 'San Bernardo',
  'Huechuraba', 'Quilicura', 'Cerrillos', 'Lo Prado', 'Quinta Normal'
];

const VALID_SORTS = {
  precio_asc: { price: 'asc' },
  precio_desc: { price: 'desc' },
  reciente: { createdAt: 'desc' },
  superficie_desc: { area: 'desc' }
};

router.get('/', async (req, res) => {
  try {
    const { comuna, tipo, precioMin, precioMax, piezas, banos, sort, page = '1', limit } = req.query;
    const where = { available: true };

    if (comuna) where.comuna = comuna;
    if (tipo) where.type = tipo;
    if (precioMin && Number(precioMin) > 0 && precioMax && Number(precioMax) > 0) {
      where.price = { gte: Number(precioMin), lte: Number(precioMax) };
    } else if (precioMin && Number(precioMin) > 0) {
      where.price = { gte: Number(precioMin) };
    } else if (precioMax && Number(precioMax) > 0) {
      where.price = { lte: Number(precioMax) };
    }
    if (piezas && Number(piezas) > 0) where.rooms = { gte: Number(piezas) };
    if (banos && Number(banos) > 0) where.bathrooms = { gte: Number(banos) };

    const orderBy = VALID_SORTS[sort] || { createdAt: 'desc' };
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(Math.max(1, Number(limit) || PAGE_SIZE), 50);
    const skip = (pageNum - 1) * pageSize;

    const [properties, total] = await Promise.all([
      prisma.property.findMany({
        where,
        /* Sin `verified`: nada en el servidor lo escribe salvo la siembra y nada
           lo comprueba, así que publicarlo —y en una ruta sin autenticar— sería
           presentar como real una verificación que todavía no existe. Vuelve con
           la verificación de identidad, no antes. */
        /* select explícito, no include a secas. Con include, Prisma devuelve
           TODOS los escalares de Property, y estas dos rutas no piden sesión:
           `address` y `ownerId` salían a cualquiera que paginara el catálogo,
           que son el domicilio de quien vive ahí y la identidad de su dueño.
           El propio mapProp del buscador los descarta — no los usa nadie. Las
           coordenadas sí se quedan: las necesita el mapa. */
        select: {
          id: true,
          title: true,
          comuna: true,
          type: true,
          price: true,
          rooms: true,
          bathrooms: true,
          area: true,
          description: true,
          photos: true,
          lat: true,
          lng: true,
          available: true,
          status: true,
          createdAt: true,
          owner: { select: { name: true } }
        },
        orderBy,
        skip,
        take: pageSize
      }),
      prisma.property.count({ where })
    ]);

    const items = properties.map(p => ({
      ...p,
      photos: (() => { try { return JSON.parse(p.photos); } catch { return []; } })()
    }));

    const pages = Math.ceil(total / pageSize);
    res.json({
      items,
      total,
      page: pageNum,
      pageSize,
      pages,
      nextPage: pageNum < pages ? pageNum + 1 : null,
      prevPage: pageNum > 1 ? pageNum - 1 : null
    });
  } catch (err) {
    console.error('List properties error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// Owner's own properties — derived from session, not manipulable params
router.get('/me', requireOwner, async (req, res) => {
  try {
    var properties = await prisma.property.findMany({
      where: { ownerId: req.userId },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(properties.map(function(p) {
      return { ...p, photos: (function() { try { return JSON.parse(p.photos); } catch(e) { return []; } })() };
    }));
  } catch (err) {
    console.error('List own properties error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });
  try {
    /* Solo lo publicado. Sin este filtro, y como los id son correlativos,
       recorrerlos devolvía borradores enteros —dirección, precio, lat, lng,
       ownerId— de propiedades que su dueño todavía no publica. El dueño lee
       las suyas por GET /api/properties/me. */
    const property = await prisma.property.findFirst({
      where: { id, available: true },
      /* Mismo select que la lista, y por la misma razón: la ficha pública no
         pide sesión. */
      select: {
        id: true, title: true, comuna: true, type: true, price: true,
        rooms: true, bathrooms: true, area: true, description: true,
        photos: true, lat: true, lng: true, available: true, status: true,
        createdAt: true,
        owner: { select: { name: true } }
      }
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
        ownerId: req.userId,
        /* Una propiedad recien creada no tiene fotografias, y sin fotografias
           no puede estar en el listado: GET / filtra por available. Antes
           nacia con available true y aparecia en el buscador vacia. Se publica
           con POST /:id/publish, que comprueba la regla. */
        available: false,
        status: 'draft'
      }
    });

    res.status(201).json({ ...property, photos: JSON.parse(property.photos) });
  } catch (err) {
    console.error('Create property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

/* Publicar es un paso con su propia comprobacion, no un campo que se escribe.
   La regla es la misma que aplica la demostracion: js/fotos-core.mjs. */
router.post('/:id/publish', requireOwner, requirePropertyOwner, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const property = await prisma.property.findUnique({ where: { id } });
    if (!property) return res.status(404).json({ error: 'Propiedad no encontrada' });

    let fotos = [];
    try { fotos = JSON.parse(property.photos); } catch { fotos = []; }

    const revision = revisarFotosDeAviso(fotos);
    if (!revision.ok) {
      return res.status(422).json({
        error: revision.error,
        faltanFotos: revision.faltan,
        minimo: MINIMO_FOTOS
      });
    }

    const updated = await prisma.property.update({
      where: { id },
      data: { available: true, status: 'active' }
    });
    res.json({ ...updated, photos: JSON.parse(updated.photos) });
  } catch (err) {
    console.error('Publish property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// §24: requirePropertyOwner middleware replaces inline ownership checks
router.put('/:id', requireOwner, requirePropertyOwner, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });
  try {
    const { title, address, comuna, type, price, rooms, bathrooms, area, description, available, lat, lng } = req.body;
    /* El POST comprueba comuna, tipo, dirección y descripción; el PUT no
       comprobaba ninguna de las cuatro. Una publicación ya viva podía quedar
       con una comuna fuera de la lista blanca que el propio buscador usa como
       contrato, y con una descripción de hasta un mega —el techo de
       express.json— que después se sirve en GET /api/properties, hasta 50 por
       página y sin pedir sesión. Mismos límites que el alta. */
    if (title !== undefined && (typeof title !== 'string' || title.length > 200)) return res.status(400).json({ error: 'Título inválido' });
    if (address !== undefined && (typeof address !== 'string' || address.length > 300)) return res.status(400).json({ error: 'Dirección inválida (máx 300 caracteres)' });
    if (comuna !== undefined && !VALID_COMUNAS.includes(comuna)) return res.status(400).json({ error: 'Comuna no válida' });
    if (type !== undefined && !VALID_TYPES.includes(type)) return res.status(400).json({ error: 'Tipo debe ser: ' + VALID_TYPES.join(', ') });
    if (price !== undefined && (!Number.isFinite(Number(price)) || Number(price) <= 0 || Number(price) > 50000000)) return res.status(400).json({ error: 'Precio debe ser positivo y razonable' });
    if (rooms !== undefined && (!Number.isInteger(Number(rooms)) || Number(rooms) < 1 || Number(rooms) > 20)) return res.status(400).json({ error: 'Piezas debe ser entero entre 1 y 20' });
    if (bathrooms !== undefined && bathrooms !== null && (!Number.isInteger(Number(bathrooms)) || Number(bathrooms) < 1 || Number(bathrooms) > 20)) return res.status(400).json({ error: 'Baños debe ser entero entre 1 y 20' });
    if (description !== undefined && description !== null && (typeof description !== 'string' || description.length > 2000)) return res.status(400).json({ error: 'Descripción máx 2000 caracteres' });

    const updated = await prisma.property.update({
      where: { id },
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
        /* `available: true` por PUT era la puerta de atras a la regla de
           fotografias: dejaba el aviso en el listado sin pasar por publish.
           Aqui solo se permite ocultar; publicar va por su ruta. */
        ...(available === false && { available: false }),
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

router.delete('/:id', requireOwner, requirePropertyOwner, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID inválido' });
  try {
    await prisma.property.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete property error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

export default router;
