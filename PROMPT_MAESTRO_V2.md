# LOFTI — PROMPT MAESTRO V2

Corrección integral, reestructuración funcional, experiencia de usuario, diseño y preparación para producción.

> Este documento es la especificación completa del trabajo pendiente sobre Lofti.
> Fases P1-P10 de la auditoría anterior ya fueron implementadas (commits 9c7eee3..904fd69).
> Este prompt V2 cubre el trabajo restante organizado en 23 fases y 160 secciones.

---

## 1. MISIÓN PRINCIPAL

Actúa como un equipo multidisciplinario senior responsable de transformar el repositorio actual de Lofti en una plataforma inmobiliaria digital integrada, intuitiva, consistente, segura, mantenible y preparada para evolucionar hacia una operación comercial real.

Tu responsabilidad consiste en:

1. Comprender integralmente el repositorio.
2. Contrastar los hallazgos de las auditorías anteriores.
3. Cuestionar las decisiones de implementación existentes.
4. Identificar problemas adicionales.
5. Diseñar soluciones coherentes.
6. Implementar las correcciones.
7. Ejecutar pruebas.
8. Corregir regresiones.
9. Validar los recorridos completos.
10. Entregar una versión efectivamente mejorada y verificable.

No quiero un informe que solamente explique qué habría que hacer. Quiero que las correcciones se ejecuten directamente en el repositorio.

---

## 3. CONTEXTO DEL NEGOCIO

Lofti es una plataforma chilena de arriendo habitacional. Su objetivo es acompañar a propietarios y arrendatarios desde la búsqueda inicial hasta la gestión de la relación contractual.

Lofti busca integrar: búsqueda de viviendas, publicación de propiedades, búsqueda de compañeros, búsqueda grupal, publicación de habitaciones, visitas, postulaciones, comunicación, negociación, contratos, gestión de pagos, documentación, acuerdos, convivencia, seguimiento de obligaciones, soporte durante el arriendo.

### 3.1. Modelo comercial protegido

- Cargo mensual al arrendatario: CLP $10.000 por contrato activo.
- Cargo mensual al propietario: CLP $10.000 por contrato activo.
- Comisión de Venti por separado: Débito 1,30% + IVA, Crédito 1,60% + IVA.
- Comisión de procesamiento asumida por el propietario.
- Lofti no cobra, retiene ni custodia la garantía.

---

## 4. IDENTIDAD VISUAL PROTEGIDA

Paleta: Burdeos #6B1518, Oliva #AEA432, Celeste #CEDAFF, Crema #F6F1EA.
Tipografías: Newsreader, Geist, Geist Mono.
Personajes oficiales: Nono, Nona, Nuñoino, Ñuñoina, Abogado, Abogada, Universitarios, Familias, etc.

### 4.3. Tres ambientes visuales

1. **Comercial/editorial**: Home, Cómo funciona, Respaldo, Precios. Ilustraciones, tipografía editorial, espacios generosos.
2. **Marketplace**: Explorador, Fichas, Búsquedas, Guardados. Fotografías reales, precios claros, filtros funcionales.
3. **Gestión privada**: Dashboard, Contratos, Pagos, Postulaciones, Mensajería. Orden, claridad, jerarquía funcional.

---

## 5. REGLAS NO NEGOCIABLES

Prohibido:
- Eliminar funcionalidades para evitar corregirlas.
- Inventar datos comerciales.
- Presentar simulaciones como operaciones reales.
- Mostrar pagos exitosos sin confirmación del servidor.
- Mostrar contratos firmados sin respaldo.
- Mostrar identidades verificadas sin verificación efectiva.
- Incorporar testimonios ficticios.
- Crear botones sin acciones reales.
- Alterar tests para ocultar errores.
- Introducir contraseñas o secretos en el repositorio.

---

## FASE 0 — LÍNEA BASE Y AUDITORÍA (§6-§9)

Preparación del repositorio, archivos prioritarios, inventario de funcionalidades, auditoría de navegación.

## FASE 1 — CORRECCIÓN DE REGRESIONES (§10-§16) — BLOQUEANTE

- §10: Regresión del módulo de precios (quoteMonthly export)
- §11: Posible duplicación de cargos en dashboard.js
- §12: Cierre de sesión completo
- §13: Accesibilidad de tarjetas del mapa
- §14: Botones de contacto y registro
- §15: Documentos demo (marca visible)
- §16: Configuración CSP y conexiones

## FASE 2 — SEGURIDAD, DESPLIEGUE Y ARQUITECTURA (§17-§24)

- §17: Exposición de archivos internos
- §18: Vercel y build
- §19: Entornos (dev/test/staging/prod)
- §20: Autenticación completa
- §21: Google y Apple auth
- §22: Modelo de roles
- §23: Modelo de datos (Prisma)
- §24: Seguridad por recurso

## FASE 3 — NAVEGACIÓN (§25-§30)

- §25-§26: Header público (con Publicar propiedad visible)
- §27: Header autenticado
- §28: Navegación móvil por rol
- §29: Footer centralizado
- §30: Continuidad de recorridos

## FASE 4 — HOME (§31-§34)

- §31-§32: Hero, secciones, jerarquía
- §33: Acciones de la home con destinos reales
- §34: Redacción comercial (eliminar "protege la garantía")

## FASE 5 — MARKETPLACE (§35-§42)

- §35: Tipos de propiedad unificados
- §36: Paginación y filtros server-side
- §37: Catálogo de comunas
- §38: Filtros organizados por prioridad
- §39: Mapa funcional
- §40: Diseño del explorador
- §41: Tarjetas de propiedades
- §42: Manejo de errores del buscador

## FASE 6 — FICHAS Y GUARDADOS (§43-§47)

- §43: URL individual por propiedad
- §44: Contenido de la ficha
- §45: Desglose económico
- §46: Guardados persistentes
- §47: Comparador de propiedades

## FASE 7 — REGISTRO Y ONBOARDING (§48-§51)

- §48: Simplificación del registro
- §49: Registro contextual
- §50: Validaciones
- §51: Estados de cuenta

## FASE 8 — PUBLICACIÓN REAL (§52-§57)

- §52: Conectar publicación con backend
- §53: Formulario por pasos
- §54: Borradores persistentes
- §55: Fotografías (carga real)
- §56: Estados de propiedad
- §57: Panel de propiedades

## FASE 9 — DASHBOARD ADAPTATIVO (§58-§67)

- §58: Eliminar dependencia de historias ficticias
- §59-§67: Dashboard por estado de usuario/rol

## FASE 10 — ARRENDAR JUNTOS (§68-§74)

- §68-§69: Buscar compañero
- §70: Compatibilidad
- §71: Buscar con amigos (grupos)
- §72: Presupuesto grupal
- §73: Ofrecer una pieza
- §74: Reemplazar compañero

## FASE 11 — POSTULACIONES, VISITAS Y MENSAJERÍA (§75-§78)

- §75: Postulaciones persistentes
- §76: Visitas con estados
- §77: Mensajería persistente
- §78: Notificaciones

## FASE 12 — NEGOCIACIÓN Y CONTRATOS (§79-§85)

- §79-§80: Negociación con propuestas/contrapropuestas
- §81-§82: Contratos con versionado
- §83: Firma electrónica (requiere proveedor)
- §84: Acta de entrega e inventario
- §85: Garantía (Lofti no custodia)

## FASE 13 — PAGOS Y CONCILIACIÓN (§86-§91)

- §86: Modelo económico centralizado
- §87: Integración Venti (requiere credenciales)
- §88: Estados de pago
- §89: Prevención de duplicados
- §90: Documentos económicos
- §91: Historial

## FASE 14 — DISEÑO VISUAL (§92-§104)

Auditoría visual, jerarquía tipográfica, espaciados, botones, formularios, tarjetas, modales, toasts, estados vacíos, carga, iconografía, ilustraciones.

## FASE 15 — ACCESIBILIDAD (§105-§108)

WCAG 2.2 AA, revisión de teclado, lectores de pantalla, lenguaje.

## FASE 16 — CASOS EXCEPCIONALES (§109-§116)

Búsqueda, publicación, postulación, visitas, contratos, pagos, sesión, convivencia.

## FASE 17 — PRIVACIDAD Y SEGURIDAD (§117-§123)

Datos personales, verificación identidad, XSS, subida archivos, dependencias, documentos legales, información comercial.

## FASE 18 — RENDIMIENTO (§124-§127)

Imágenes, CSS, JavaScript, mediciones Lighthouse.

## FASE 19 — SEO (§128-§129)

Meta tags, Open Graph, sitemap, URLs compartibles.

## FASE 20 — QA Y PRUEBAS E2E (§130-§133)

20 pruebas E2E definidas. Tests unitarios e integración.

## FASE 21 — ORDEN DE IMPLEMENTACIÓN (§134-§143)

### Entrega 1 — Regresiones (BLOQUEANTE)
Tests de precios, módulo de precios, posible doble cobro, cierre de sesión, accesibilidad de tarjetas, contacto de propiedades, documentos demo, CSP.

### Entrega 2 — Seguridad y Arquitectura
Distribución pública, archivos privados, build, entornos, sesiones, autorización, arquitectura de datos.

### Entrega 3 — Navegación y Registro
Header, footer, navegación móvil, roles, login, registro contextual, rutas, continuidad, acciones de home.

### Entrega 4 — Marketplace
Tipos de propiedad, comunas, filtros, paginación, mapa, fichas, URLs, publicación, fotografías, guardados.

### Entrega 5 — Dashboard
Estados reales, panel arrendatario, panel propietario, mis propiedades, estados vacíos, eliminar datos demo.

### Entrega 6 — Interacción entre partes
Postulaciones, visitas, mensajería, negociación, notificaciones.

### Entrega 7 — Arrendar Juntos
Compatibilidad, grupos, invitaciones, favoritos compartidos, presupuesto, piezas, reemplazo.

### Entrega 8 — Contratos y Pagos (REQUIERE: Venti, firma electrónica)
Modelo contractual, versionado, estados, documentos, verificación, adaptadores, pagos, conciliación.

### Entrega 9 — Diseño y Experiencia
Home, explorador, fichas, registro, publicación, arrendar juntos, dashboards, sistema de diseño, accesibilidad, responsive.

### Entrega 10 — Auditoría Final QA
Revisión independiente de todo el repositorio.

---

## ENTREGABLES (§147-§157)

- Repositorio corregido
- Informe ejecutivo
- Matriz de hallazgos
- Matriz de cumplimiento del prompt
- Mapa de navegación
- Documentación de arquitectura
- Evidencia visual (antes/después)
- Resultados QA
- Archivos modificados
- Bloqueos externos
- Instrucciones técnicas

---

## NOTA: Estado actual (diciembre 2026)

P1-P10 de auditoría anterior completadas:
- P1: Nav redesign
- P2: Empty states, notifications, visual consistency
- P3: Forms feedback, keyboard nav, alert removal
- P4: Toast feedback for reviews + profile
- P5: Inline style consolidation, type=module fix
- P6: Demo page inline style consolidation
- P7: Modal styles, utility classes, aria-describedby
- P8: Negociacion + 5 HTML pages inline style extraction
- P9: Accessibility: labels, th scope, ARIA radiogroup
- P10: Security, privacy & deploy hardening

Items pre-producción pendientes: Venti, verificación identidad, firma electrónica, revisión jurídica, Redis/PG, CSRF, recuperación contraseña.
