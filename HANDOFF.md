# Lofti — Handoff para continuar desarrollo

## Qué es Lofti
Plataforma chilena de arriendo digital. Sitio HTML estático multi-página + backend Node/Express/Prisma/SQLite. Deploy en Vercel (Hobby plan). Producción (lofti.cl) muestra solo `public/index.html` (coming soon). El sitio en desarrollo está en la raíz del proyecto.

## Estado actual — Todo sin commitear
Hay ~6,580 líneas eliminadas y ~1,684 agregadas respecto al último commit. Cambios NO commiteados. 6 fases de mejora completadas:

### Fase 1: Bugs críticos y seguridad (COMPLETADA)
- Fix cookie logout: `res.clearCookie('lofti.sid')` en `server/routes/auth.js`
- No exponer `owner.phone` sin auth en GET `/api/properties/:id`
- CSP meta tag agregado a `companeros.html` y `demo.html`
- Singleton PrismaClient: `server/lib/prisma.js` importado desde rutas
- `server/.env` en `.gitignore`, creado `server/.env.example`

### Fase 2: Extracción scripts duplicados (COMPLETADA)
- ~3,175 líneas inline eliminadas de 6 páginas
- 12 archivos JS compartidos creados en `js/` (IIFE, no modules)
- Cada página pasó de ~800 a ~150-250 líneas
- Scripts: analytics, hero-gradient, faq-animation, role-selector, calculator-inline, auth-registration, modal-trap, kyc-modal, payment-sim, property-detail, path-cards, process-flow

### Fase 3: Limpieza CSS (COMPLETADA)
- ~600 líneas CSS muerto eliminadas de `styles.css`
- Leaflet CSS (661 líneas) extraído a `css/leaflet.css`, carga dinámica en `property-explorer.js`
- `styles.css`: de 2,427 a 1,393 líneas

### Fase 4: Accesibilidad (COMPLETADA)
- Alt text en 6 imágenes situación (index.html) y 3 imágenes propiedades (JS dinámico)
- Labels `class="vh"` en formulario auth
- `--muted` color oscurecido a `#5C5349` para pasar WCAG AA en `--surface`
- Tab keyboard navigation (ArrowLeft/Right) en como-funciona.html
- Keydown Enter/Space en process-flow.js step buttons
- `<section id="equipo">` movida dentro de `<main>`

### Fase 5: Infraestructura (COMPLETADA)
- `package.json` raíz: `npm test` y `npm run preview`
- `multer` eliminado de server/package.json (no usado)
- `.claude/launch.json` con `lofti-dev` (npx serve :8080) y `lofti-server` (:3000)

### Fase 6: Backend hardening (COMPLETADA)
- TODO prominente sobre MemoryStore en `server/index.js`
- Validación input en POST `/api/properties`: tipos, comunas, longitudes, rangos
- API_BASE detection mejorada en `property-explorer.js` y `auth-registration.js`

## Restricciones del proyecto (OBLIGATORIAS)
- **NUNCA** simular integración real Venti — usar NOT_CONFIGURED adapters
- **Nunca** decir "listo para producción" mientras Venti, identidad, firma, tratamiento datos carezcan de evidencia
- **No** modificar `index_single_page_backup.html`
- **No** modificar `public/index.html` sin instrucción explícita (es coming soon en producción)
- **No** inventar propiedades, precios, testimonios, estadísticas ni funcionalidades
- **Nunca** almacenar keys o .env en entregables, commits, respuestas ni logs
- Control de acceso **SIEMPRE** en servidor
- `setTimeout` **nunca** para asserting payment/verification/status confirmation success
- Home hero **CONGELADO**: conservar HTML/CSS principal, ilustración skyline, gradiente, dimensiones
- Sin rediseño total de marca
- **Fondos blancos obligatorios**
- Solo fonts: **Newsreader + Geist + Geist Mono**
- Solo colores token: burgundy `#6B1518`, oliva `#AEA432`, celeste `#CEDAFF`, crema `#F6F1EA`, tinta `#1F1B19`
- Assets canon: SOLO ilustraciones de `img/lofti-editorial/`
- No reemplazar fotografías inmuebles por caricaturas
- Preservar funcionalidad: no romper selectores `.aj-*`, `.v15-*`, tabs, filtros Lista/Mapa, calculadora, `js/site-nav.js`
- NO usar `type="module"` en scripts (browser pane los stripea) — usar IIFE
- Documentos legales son modelos referenciales, NO asesoría legal
- PDF generation: fpdf2 con Latin-1 (tildes reemplazadas por ASCII)

## Stack técnico
- HTML estático multi-página, sin React, sin framework, sin build system
- CSS custom properties en `:root`, sin Tailwind, sin preprocessors
- Fonts: Newsreader (display), Geist (sans/UI), Geist Mono (labels/datos)
- Tokens: `--brand:#6B1518`, `--match:#AEA432`, `--home:#CEDAFF`, `--surface:#F6F1EA`, `--ink:#1F1B19`, `--muted:#5C5349`
- Scripts IIFE con early return si DOM elements no existen
- `window._modalTrap` focus trap stack para modales
- `window._loftiTrack` y `window._esc` expuestos por analytics.js
- Leaflet/OpenStreetMap para mapa (carga dinámica desde unpkg CDN)
- Backend: Node + Express + Prisma + SQLite en `server/`
- Vercel deploy: `outputDirectory: "public"` (solo coming soon)
- Tests: `node --test js/pricing.test.js` (14 tests, todos pasan)

## Estructura de archivos
```
Páginas HTML (raíz):
  index.html (264), como-funciona.html (175), vivienda.html (182),
  precios.html (149), respaldo.html (143), preguntas.html (254),
  companeros.html (405), demo.html (445)

CSS:
  styles.css (1,393), css/leaflet.css (661 — lib, carga dinámica)

JS compartidos (js/):
  site-nav.js (109), analytics.js (13), hero-gradient.js (74),
  faq-animation.js (21), role-selector.js (16), calculator-inline.js (26),
  auth-registration.js (92), modal-trap.js (31), kyc-modal.js (48),
  payment-sim.js (19), property-detail.js (27), property-explorer.js (492),
  path-cards.js (19), process-flow.js (124), pricing.js (31),
  pricing-ui.js (57), pricing.test.js (88), arrendar-juntos.js (468),
  demo-state.js (122)

Backend (server/):
  index.js (67), lib/prisma.js (5), middleware/auth.js (16),
  routes/auth.js (121), routes/properties.js (172)

Config:
  package.json, vercel.json, .claude/launch.json
```

## Script tail estándar (todas las páginas excepto precios)
```html
<script src="js/analytics.js"></script>
<script src="js/hero-gradient.js"></script>
<script src="js/faq-animation.js"></script>
<script src="js/role-selector.js"></script>
<script src="js/calculator-inline.js"></script>
<script src="js/auth-registration.js"></script>
<script src="js/property-explorer.js"></script>
<script src="js/modal-trap.js"></script>
[kyc-ov HTML div]
<script src="js/kyc-modal.js"></script>
<script src="js/payment-sim.js"></script>
[prop-ov HTML div]
<script src="js/property-detail.js"></script>
<script src="js/path-cards.js"></script>
[proc-ov HTML div]
<script src="js/process-flow.js"></script>
```

## Para previsualizar
```bash
npm run preview
# Abre http://localhost:8080 — sitio completo en desarrollo
```

## Para correr backend (necesita DB)
```bash
cd server && npm install && npx prisma db push && node index.js
# API en http://localhost:3000
```

## Próximos pasos posibles
- Commitear todos los cambios (6 fases)
- Mejorar companeros.html y demo.html (no fueron refactorizados en detalle)
- Agregar más tests
- Preparar para cuando Venti/verificación de identidad estén listos
- Responsive testing más exhaustivo
- SEO meta tags
