/**
 * Lofti — Datos ficticios de demostración.
 * Única fuente de verdad del catálogo y de las historias demo.
 * Nada aquí representa personas, propiedades ni montos reales.
 *
 * Construye el dataset con fechas relativas al momento de inicialización
 * (no aleatorias: se generan una vez y demo-state.js las persiste).
 */
var LOFTI_DEMO_FIXTURES = (function () {
  'use strict';

  var DEMO_IMG = 'img/card.webp';
  var DEMO_IMG_2 = 'img/ejemplo_de_publicaci_n.webp';
  var DEMO_IMG_3 = 'img/ejemplo__requisitos_de_una_pie.webp';

  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function period(d) {
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m;
  }
  /* Fecha de publicacion, para que «Mas recientes» ordene por algo real.
     Dias fijos hacia atras: mismas fixtures, mismo orden, siempre. */
  var DIAS_PUBLICADA = { 1: 3, 2: 12, 3: 1, 4: 28, 5: 7, 6: 45, 7: 19, 8: 2, 9: 34, 20: 9, 21: 22 };
  function publicada(id, now) { return iso(addDays(now, -(DIAS_PUBLICADA[id] || 60))); }

  function addDays(base, n) { var d = new Date(base.getTime()); d.setDate(d.getDate() + n); return d; }
  function addMonths(base, n) { var d = new Date(base.getTime()); d.setMonth(d.getMonth() + n); return d; }
  function firstOfMonth(base, n) { return new Date(base.getFullYear(), base.getMonth() + (n || 0), 1); }
  function ts(d) { return d.getTime(); }

  /* iso() es para guardar; esto es para leer. Una notificación que dice
     «vence el 2027-01-05» está mostrando el formato de la base de datos. */
  function legible(d) {
    return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* Imágenes marcadas como demostración: no son fotografías de inmuebles reales. */
  function photo(src, alt) { return { src: src, alt: alt || '', demoPlaceholder: true }; }

  /* Interiores de ejemplo, uno por aviso y siempre el mismo: la foto va
     atada al id del aviso, no a su posición en los resultados, así que
     filtrar u ordenar no la cambia y el listado, el mapa, guardados y la
     ficha muestran la misma. No se asignan a avisos reales. */
  function interior(n, alt) {
    return photo('img/demo-interiores/int-' + n + '.webp', alt || ALT_INTERIOR[n] || '');
  }

  /* Qué se ve en cada una de las ocho. El texto alternativo tiene que
     describir la fotografía, y la misma puede salir en varios avisos. */
  var ALT_INTERIOR = {
    1: 'Living con sofá claro, mesa de centro y salida al balcón',
    2: 'Terraza con mesa, sillas de mimbre y vista a la cordillera',
    3: 'Cocina abierta de muebles verdes con mesón y dos piso altos',
    4: 'Living con muro de ladrillo, sofá verde oscuro y estantería',
    5: 'Dormitorio con cama de dos plazas y ventanal a la ciudad',
    6: 'Living con sofá verde, láminas enmarcadas y ventana al patio',
    7: 'Living amplio con sofá de cuero, ventanales y piso de madera',
    8: 'Estudio con cama, escritorio y repisas sobre el muro'
  };

  /* Tres vistas por aviso en vez de una. La primera es la de siempre, así
     que el listado, el mapa y guardados siguen mostrando la misma; las
     otras dos salen del mismo grupo de ocho, elegidas por el número de la
     primera para que un aviso enseñe siempre las mismas tres y no cambien
     al recargar. Son interiores de ejemplo, no fotografías del inmueble:
     van marcadas como tales y no se asignan a avisos reales. */
  function galeria(n) {
    var otra = (n % 8) + 1;
    var tercera = ((n + 3) % 8) + 1;
    return [interior(n), interior(otra), interior(tercera)];
  }

  /* ── Personas ficticias ──────────────────────────────────────────── */
  function users() {
    return [
      { id: 'u-tenant-1',  name: 'Martín Soto',      role: 'inquilino',    initials: 'MS', demo: true },
      { id: 'u-tenant-2',  name: 'Javiera Rojas',    role: 'inquilino',    initials: 'JR', demo: true },
      { id: 'u-tenant-3',  name: 'Ignacio Flores',   role: 'inquilino',    initials: 'IF', demo: true },
      { id: 'u-owner-1',   name: 'María Ignacia Fernández', role: 'propietario',  initials: 'MI', rut: '20.283.993-2', demo: true },
      { id: 'u-owner-2',   name: 'Patricia Herrera', role: 'propietario',  initials: 'PH', demo: true },
      { id: 'u-owner-3',   name: 'Rodrigo Valdés',   role: 'propietario',  initials: 'RV', demo: true },
      { id: 'u-new-tenant', name: 'Cuenta nueva',    role: 'inquilino',    initials: 'TU', demo: true, isNew: true },
      { id: 'u-new-owner',  name: 'Cuenta nueva',    role: 'propietario',  initials: 'TU', demo: true, isNew: true }
    ];
  }

  /* ── Catálogo compartido ─────────────────────────────────────────────
     Sectores aproximados por comuna, sin direcciones exactas (privacidad). */
  function catalog(now) {
    var soon = iso(addDays(now, 20));
    var later = iso(addDays(now, 45));
    return [
      { id: 1, ownerId: 'u-owner-2', publicadaEn: publicada(1, now), titulo: 'Departamento luminoso en Providencia', comuna: 'Providencia',
        sector: 'Cerca de Av. Providencia', tipo: 'departamento', precio: 420000, gastosComunes: 55000,
        piezas: 2, banos: 1, m2: 48, amoblado: false, lat: -33.432, lng: -70.614,
        status: 'published', disponible: soon,
        photos: galeria(2),
        descripcion: 'Dos dormitorios, living comedor y cocina separada. Edificio con conserjería. A ocho cuadras del metro.',
        demo: true },
      { id: 2, ownerId: 'u-owner-2', publicadaEn: publicada(2, now), titulo: 'Departamento en Ñuñoa, cerca del metro', comuna: 'Ñuñoa',
        sector: 'Sector Plaza Ñuñoa', tipo: 'departamento', precio: 380000, gastosComunes: 48000,
        piezas: 2, banos: 1, m2: 52, amoblado: false, lat: -33.456, lng: -70.598,
        status: 'published', disponible: soon,
        photos: galeria(1),
        descripcion: 'Departamento interior, silencioso, con logia. Estacionamiento opcional.',
        demo: true },
      { id: 3, ownerId: 'u-owner-3', publicadaEn: publicada(3, now), titulo: 'Casa familiar en Independencia', comuna: 'Independencia',
        sector: 'Sector Av. Independencia', tipo: 'casa', precio: 590000, gastosComunes: 0,
        piezas: 3, banos: 2, m2: 74, amoblado: false, lat: -33.4178, lng: -70.6648,
        status: 'published', disponible: later,
        photos: galeria(7),
        descripcion: 'Casa de un piso con patio y quincho. Tres dormitorios, dos baños.',
        demo: true },
      { id: 4, ownerId: 'u-owner-3', publicadaEn: publicada(4, now), titulo: 'Estudio en Santiago Centro', comuna: 'Santiago',
        sector: 'Barrio República', tipo: 'estudio', precio: 270000, gastosComunes: 40000,
        piezas: 1, banos: 1, m2: 34, amoblado: true, lat: -33.446, lng: -70.656,
        status: 'published', disponible: iso(addDays(now, 8)),
        photos: galeria(8),
        descripcion: 'Estudio amoblado con cocina americana. Incluye cama, escritorio y refrigerador.',
        demo: true },
      { id: 5, ownerId: 'u-owner-2', publicadaEn: publicada(5, now), titulo: 'Casa con terraza en Estación Central', comuna: 'Estación Central',
        sector: 'Sector Av. Ecuador', tipo: 'casa', precio: 450000, gastosComunes: 0,
        piezas: 3, banos: 2, m2: 68, amoblado: false, lat: -33.4521, lng: -70.6842,
        status: 'published', disponible: soon,
        photos: galeria(6),
        descripcion: 'Casa con terraza techada y estacionamiento. Cerca de colegios y feria.',
        demo: true },
      { id: 6, ownerId: 'u-owner-3', publicadaEn: publicada(6, now), titulo: 'Habitación luminosa en Providencia', comuna: 'Providencia',
        sector: 'Barrio Bellas Artes', tipo: 'habitacion', precio: 330000, gastosComunes: 0,
        piezas: 1, banos: 1, m2: 16, amoblado: true, lat: -33.429, lng: -70.610,
        status: 'published', disponible: iso(addDays(now, 5)), photos: [photo(DEMO_IMG_3, 'Pieza amoblada con cama y escritorio')],
        descripcion: 'Pieza amoblada con baño privado. Cocina y living compartidos con dos residentes.',
        demo: true },
      { id: 7, ownerId: 'u-owner-3', publicadaEn: publicada(7, now), titulo: 'Habitación amplia en Ñuñoa', comuna: 'Ñuñoa',
        sector: 'Sector Irarrázaval', tipo: 'habitacion', precio: 260000, gastosComunes: 0,
        piezas: 1, banos: 1, m2: 14, amoblado: true, lat: -33.453, lng: -70.601,
        status: 'published', disponible: soon,
        photos: galeria(5),
        descripcion: 'Pieza amoblada, baño compartido con un residente. WiFi y gastos incluidos.',
        demo: true },
      { id: 8, ownerId: 'u-owner-2', publicadaEn: publicada(8, now), titulo: 'Departamento en Santiago, buen metro', comuna: 'Santiago',
        sector: 'Barrio Yungay', tipo: 'departamento', precio: 340000, gastosComunes: 45000,
        piezas: 2, banos: 1, m2: 50, amoblado: false, lat: -33.449, lng: -70.651,
        status: 'published', disponible: later,
        photos: galeria(4),
        descripcion: 'Dos dormitorios a tres cuadras del metro. Edificio con bicicletero.',
        demo: true }
    ];
  }

  /* ── Propiedades de la propietaria con actividad (u-owner-1) ─────── */
  function ownerProperties(now) {
    return [
      { id: 20, ownerId: 'u-owner-1', publicadaEn: publicada(20, now), titulo: 'Departamento 2D/1B en Ñuñoa', comuna: 'Ñuñoa',
        sector: 'Sector Chile España', tipo: 'departamento', precio: 450000, gastosComunes: 52000,
        piezas: 2, banos: 1, m2: 55, amoblado: false, lat: -33.459, lng: -70.605,
        status: 'rented', disponible: null, photos: [photo(DEMO_IMG), photo(DEMO_IMG_2)],
        descripcion: 'Dos dormitorios con closet, living comedor y logia. Edificio con conserjería.',
        demo: true },
      { id: 21, ownerId: 'u-owner-1', publicadaEn: publicada(21, now), titulo: 'Departamento 1D/1B en Santiago Centro', comuna: 'Santiago',
        sector: 'Barrio Lastarria', tipo: 'departamento', precio: 390000, gastosComunes: 50000,
        piezas: 1, banos: 1, m2: 38, amoblado: true, lat: -33.438, lng: -70.642,
        status: 'published', disponible: iso(addDays(now, 12)),
        photos: galeria(3),
        descripcion: 'Un dormitorio amoblado, cocina equipada. A dos cuadras del metro.',
        demo: true },
      { id: 22, ownerId: 'u-owner-1', publicadaEn: publicada(22, now), titulo: 'Pieza en Estación Central', comuna: 'Estación Central',
        sector: null, tipo: 'habitacion', precio: 0, gastosComunes: 0,
        piezas: 1, banos: 1, m2: 0, amoblado: false, lat: null, lng: null,
        status: 'draft', disponible: null, photos: [],
        descripcion: '', demo: true }
    ];
  }

  /* ── Escenario con actividad ─────────────────────────────────────── */
  function activityDataset(now) {
    var contractStart = firstOfMonth(now, -9);
    var contractEnd = addDays(addMonths(contractStart, 12), -1);
    var props = catalog(now).concat(ownerProperties(now));

    var payments = [];
    var m = new Date(contractStart.getTime());
    while (period(m) <= period(now)) {
      var due = new Date(m.getFullYear(), m.getMonth(), 5);
      payments.push({
        /* El id lleva el contrato, igual que en demo-service: con dos
           arriendos a la vez, dos cobros del mismo mes chocaban. */
        id: 'pay-c-1-' + period(m),
        contractId: 'c-1',
        period: period(m),
        dueDate: iso(due),
        rentClp: 450000,
        method: 'debit',
        status: 'approved',
        paidAt: iso(addDays(due, -2)),
        receiptId: 'DEMO-' + period(m).replace('-', '') + '-0001',
        attempts: 1
      });
      m = addMonths(m, 1);
    }
    var nextDue = new Date(now.getFullYear(), now.getMonth() + 1, 5);
    payments.push({
      id: 'pay-c-1-' + period(nextDue),
      contractId: 'c-1',
      period: period(nextDue),
      dueDate: iso(nextDue),
      rentClp: 450000,
      method: null,
      status: 'payment_pending',
      paidAt: null,
      receiptId: null,
      attempts: 0
    });

    return {
      datasetId: 'ds-activity',
      createdAt: ts(now),
      users: users(),
      properties: props,
      saved: [{ userId: 'u-tenant-1', propertyId: 1, at: ts(addDays(now, -12)) },
              { userId: 'u-tenant-1', propertyId: 5, at: ts(addDays(now, -5)) }],
      conversations: [
        { id: 'conv-1', propertyId: 20, participants: ['u-tenant-1', 'u-owner-1'],
          topic: 'tenancy', unread: { 'u-tenant-1': 0, 'u-owner-1': 1 }, updatedAt: ts(addDays(now, -1)) },
        { id: 'conv-2', propertyId: 1, participants: ['u-tenant-1', 'u-owner-2'],
          topic: 'inquiry', unread: { 'u-tenant-1': 1, 'u-owner-2': 0 }, updatedAt: ts(addDays(now, -2)) },
        { id: 'conv-3', propertyId: 21, participants: ['u-tenant-2', 'u-owner-1'],
          topic: 'application', unread: { 'u-tenant-2': 0, 'u-owner-1': 2 }, updatedAt: ts(addDays(now, -1)) },
        { id: 'conv-4', propertyId: 21, participants: ['u-tenant-3', 'u-owner-1'],
          topic: 'inquiry', unread: { 'u-tenant-3': 0, 'u-owner-1': 1 }, updatedAt: ts(addDays(now, -6)) },
        { id: 'conv-5', propertyId: 21, participants: ['u-tenant-1', 'u-owner-1'],
          topic: 'negotiation', unread: { 'u-tenant-1': 1, 'u-owner-1': 0 }, updatedAt: ts(addDays(now, -4)) }
      ],
      messages: [
        { id: 'msg-1', conversationId: 'conv-1', from: 'u-tenant-1',
          body: 'Hola María Ignacia, te escribo porque hay una filtración en el baño. Subí una foto a la solicitud.',
          at: ts(addDays(now, -4)) },
        { id: 'msg-2', conversationId: 'conv-1', from: 'u-owner-1',
          body: 'Hola Martín, gracias por avisar. Voy a coordinar con un gásfiter esta semana.',
          at: ts(addDays(now, -3)) },
        { id: 'msg-3', conversationId: 'conv-1', from: 'u-tenant-1',
          body: 'Perfecto. Después de las 18:00 me acomoda cualquier día.',
          at: ts(addDays(now, -1)) },

        { id: 'msg-4', conversationId: 'conv-2', from: 'u-tenant-1',
          body: 'Hola, ¿el departamento sigue disponible?',
          at: ts(addDays(now, -9)) },
        { id: 'msg-5', conversationId: 'conv-2', from: 'u-owner-2',
          body: 'Hola, sí. ¿Te acomoda visitarlo el jueves en la tarde?',
          at: ts(addDays(now, -8)) },
        { id: 'msg-6', conversationId: 'conv-2', from: 'u-tenant-1',
          body: 'Sí, después de las 18:00 podría.',
          at: ts(addDays(now, -8)) },
        { id: 'msg-7', conversationId: 'conv-2', from: 'u-owner-2',
          body: 'Listo, dejé la visita agendada. Cualquier cosa me escribes por aquí.',
          at: ts(addDays(now, -2)) },

        { id: 'msg-8', conversationId: 'conv-3', from: 'u-tenant-2',
          body: 'Hola María Ignacia, envié mi postulación al departamento de Lastarria.',
          at: ts(addDays(now, -2)) },
        { id: 'msg-9', conversationId: 'conv-3', from: 'u-tenant-2',
          body: '¿Necesitas algún documento adicional?',
          at: ts(addDays(now, -1)) },

        { id: 'msg-10', conversationId: 'conv-4', from: 'u-tenant-3',
          body: 'Buenas, ¿acepta mascotas el departamento?',
          at: ts(addDays(now, -6)) },

        { id: 'msg-11', conversationId: 'conv-5', from: 'u-owner-1',
          body: 'Martín, acepté tu postulación. Dejé las condiciones para que las revises.',
          at: ts(addDays(now, -4)) }
      ],
      applications: [
        { id: 'app-1', propertyId: 1, tenantId: 'u-tenant-1', ownerId: 'u-owner-2',
          status: 'app_reviewing', createdAt: ts(addDays(now, -7)), updatedAt: ts(addDays(now, -3)),
          note: 'Trabajo con contrato indefinido. Podría tomar el arriendo desde el próximo mes.' },
        { id: 'app-2', propertyId: 21, tenantId: 'u-tenant-1', ownerId: 'u-owner-1',
          status: 'app_accepted', createdAt: ts(addDays(now, -14)), updatedAt: ts(addDays(now, -4)),
          note: 'Mi contrato actual termina pronto y me interesa quedarme en el sector.' },
        { id: 'app-3', propertyId: 21, tenantId: 'u-tenant-2', ownerId: 'u-owner-1',
          status: 'app_sent', createdAt: ts(addDays(now, -2)), updatedAt: ts(addDays(now, -2)),
          note: 'Me interesa tomarlo desde el día 1 del próximo mes.' }
      ],
      visits: [
        { id: 'v-1', propertyId: 1, tenantId: 'u-tenant-1', ownerId: 'u-owner-2',
          status: 'scheduled', at: iso(addDays(now, 3)), time: '18:30' },
        { id: 'v-2', propertyId: 21, tenantId: 'u-tenant-2', ownerId: 'u-owner-1',
          status: 'scheduled', at: iso(addDays(now, 2)), time: '12:00' },
        /* Pedida y sin responder: es la que le pone al propietario el
           «Aceptar o rechazar» en lo que necesita su atención. */
        { id: 'v-3', propertyId: 21, tenantId: 'u-tenant-3', ownerId: 'u-owner-1',
          status: 'requested', at: iso(addDays(now, 4)), time: '17:00' }
      ],
      negotiations: [
        { id: 'neg-1', applicationId: 'app-2', propertyId: 21, tenantId: 'u-tenant-1', ownerId: 'u-owner-1',
          status: 'agreement_pending', revision: 0,
          rentClp: 390000, depositClp: 390000, startDate: iso(firstOfMonth(now, 1)), months: 12,
          tenantAcceptedAt: null, ownerAcceptedAt: null, updatedAt: ts(addDays(now, -4)) }
      ],
      contracts: [
        { id: 'c-1', negotiationId: null, propertyId: 20, tenantId: 'u-tenant-1', ownerId: 'u-owner-1',
          status: 'active', rentClp: 450000, depositClp: 450000,
          startDate: iso(contractStart), endDate: iso(contractEnd), months: 12,
          tenantAcceptedAt: ts(addDays(contractStart, -10)), ownerAcceptedAt: ts(addDays(contractStart, -10)),
          signedAt: ts(addDays(contractStart, -7)), demoDocument: true }
      ],
      payments: payments,
      /* Garantia del contrato activo, modelo A: Lofti guarda el registro, no
         el dinero. Arranca entregada y confirmada, sin descuentos, que es el
         estado normal de un arriendo en curso. El ejemplo del capitulo 9.8
         —$600.000 con descuentos discutidos— se arma desde la pantalla con
         las mismas operaciones, no se deja precargado. */
      guarantees: [
        { id: 'g-1', contractId: 'c-1', propertyId: 20,
          /* Quien aporta y quien recibe, por separado: no es lo mismo. */
          aportantes: [{ userId: 'u-tenant-1', montoClp: 450000 }],
          beneficiarioId: 'u-owner-1',
          /* El beneficiario se da por verificado solo con identidad validada,
             que no esta integrada. Hasta entonces, pendiente. */
          beneficiarioVerificado: false,
          moneda: 'CLP',
          respaldadoClp: 450000,
          reajusteClp: 0,
          entrega: { declaradaEl: ts(addDays(contractStart, -5)), medio: 'transferencia',
                     constancia: 'comprobante-demo-1', confirmadaEl: ts(addDays(contractStart, -4)) },
          descuentos: [],
          devoluciones: [],
          eventos: [
            { actorId: 'u-tenant-1', accion: 'informar_entrega', at: ts(addDays(contractStart, -5)) },
            { actorId: 'u-owner-1', accion: 'confirmar_recepcion', at: ts(addDays(contractStart, -4)) }
          ],
          demo: true }
      ],
      maintenance: [
        { id: 'm-1', contractId: 'c-1', propertyId: 20, tenantId: 'u-tenant-1', ownerId: 'u-owner-1',
          title: 'Filtración en el baño', category: 'gasfiteria', status: 'in_review',
          description: 'Hay una filtración bajo el lavamanos. Moja el piso cuando se usa la llave.',
          attachments: [], createdAt: ts(addDays(now, -4)), updatedAt: ts(addDays(now, -3)),
          replies: [{ from: 'u-owner-1', body: 'Voy a coordinar con un gásfiter esta semana.', at: ts(addDays(now, -3)) }] }
      ],
      notifications: [
        { id: 'n-1', userId: 'u-tenant-1', kind: 'payment',
          title: 'Tu próximo pago vence el ' + legible(nextDue), at: ts(addDays(now, -1)), read: false },
        { id: 'n-2', userId: 'u-tenant-1', kind: 'visit',
          title: 'Visita agendada para el ' + legible(addDays(now, 3)) + ' a las 18:30', at: ts(addDays(now, -2)), read: false },
        { id: 'n-3', userId: 'u-tenant-1', kind: 'application',
          title: 'Tu postulación en Providencia está en revisión', at: ts(addDays(now, -3)), read: true },
        { id: 'n-4', userId: 'u-owner-1', kind: 'application',
          title: 'Tienes una postulación por revisar en Santiago Centro', at: ts(addDays(now, -2)), read: false },
        { id: 'n-5', userId: 'u-owner-1', kind: 'maintenance',
          title: 'Solicitud de mantenimiento pendiente en Ñuñoa', at: ts(addDays(now, -3)), read: false },
        { id: 'n-6', userId: 'u-owner-1', kind: 'payment',
          title: 'Pago de ' + period(now) + ' registrado', at: ts(addDays(now, -6)), read: true }
      ],
      activity: [
        { id: 'a-1', userId: 'u-tenant-1', text: 'Enviaste una postulación en Providencia', at: ts(addDays(now, -7)) },
        { id: 'a-2', userId: 'u-tenant-1', text: 'Guardaste una propiedad en Estación Central', at: ts(addDays(now, -5)) },
        { id: 'a-3', userId: 'u-owner-1', text: 'Publicaste el departamento de Santiago Centro', at: ts(addDays(now, -16)) }
      ]
    };
  }

  /* ── Escenario de cuenta nueva ───────────────────────────────────────
     Mismo catálogo para explorar; sin actividad propia del usuario. */
  function blankDataset(now) {
    return {
      datasetId: 'ds-blank',
      createdAt: ts(now),
      users: users(),
      properties: catalog(now),
      saved: [],
      conversations: [],
      messages: [],
      applications: [],
      visits: [],
      negotiations: [],
      contracts: [],
      payments: [],
      guarantees: [],
      maintenance: [],
      notifications: [],
      activity: []
    };
  }

  function build(datasetId, now) {
    now = now || new Date();
    if (datasetId === 'ds-blank') return blankDataset(now);
    return activityDataset(now);
  }

  return {
    build: build,
    DATASETS: ['ds-activity', 'ds-blank'],
    DEMO_USER: { 'ds-activity': { inquilino: 'u-tenant-1', propietario: 'u-owner-1' },
                 'ds-blank':    { inquilino: 'u-new-tenant', propietario: 'u-new-owner' } },
    iso: iso,
    period: period,
    addDays: addDays,
    addMonths: addMonths
  };
})();
if (typeof window !== 'undefined') window.LOFTI_DEMO_FIXTURES = LOFTI_DEMO_FIXTURES;
