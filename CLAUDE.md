# Lofti — CLAUDE.md

Plataforma digital de intermediación para arriendo urbano en Santiago de Chile.
Conecta arrendatarios y propietarios: búsqueda de vivienda, verificación de identidad, generación de contratos, cobro de arriendo mensual, documentación de procesos.

## Repo y deploy

- **GitHub**: `mifernandez-afk/Lofti-Web` (branch: main)
- **Vercel**: proyecto `lofti1/lofti-web`, dominio `www.loftichile.cl`
- **outputDirectory**: `"."` (raíz, no `public/`)
- **Auto-deploy**: push a main despliega automáticamente
- **Dev server local**: `npx serve . -p 8080`

## Stack técnico

- **Frontend**: HTML estático multi-página. Sin React, sin build system.
- **Backend**: Node + Express + Prisma + SQLite en `server/`
- **Mapa**: Leaflet (BSD-2) via CDN + OpenStreetMap tiles
- **Fonts**: Google Fonts — Newsreader (display), Geist (sans/UI), Geist Mono (labels/data)
- **Iconos**: Phosphor (MIT), solo de `img/lofti-editorial/`

## Arquitectura de páginas

- `puerta.html` — Gate de acceso. Muestra "En desarrollo", botón secreto en la O del logo revela input.
- `index.html` — Landing/demo principal
- 24 páginas internas (como-funciona, vivienda, precios, dashboard, perfil, etc.)
- `public/index.html` — Coming soon page (público/desplegado)
- `index_single_page_backup.html` — Backup, NO MODIFICAR
- `terminos.html`, `privacidad.html` — Placeholders legales

## Sistema de acceso (gate)

- Toda página tiene role gate: `if(!localStorage.getItem('lofti-role'))location.replace('/puerta')`
- Códigos de acceso: solo `INQUILINO` y `ARRENDATARIO` (mayúsculas exactas, case-sensitive)
- `INQUILINO` → rol `inquilino`, `ARRENDATARIO` → rol `propietario`
- Rol guardado en `localStorage` como `lofti-role`
- Salir: `?exit` en URL limpia rol y redirige a puerta

## Design tokens (CSS custom properties en `:root`)

```css
--brand: #6B1518        /* burgundy */
--brand-soft: #F2CBCC
--brand-tint: #F8EDEC
--match: #AEA432        /* oliva */
--home: #CEDAFF         /* celeste */
--surface: #F6F1EA      /* crema */
--paper: #FFFFFF
--ink: #1F1B19          /* tinta */
--ink-2: #3D3632
--muted: #6B625A
--line: #E6DED4
--line-strong: #D5CABD
--success: #3F6B2A
--warning: #A45A12
--danger: #A3261E
```

Dark mode soportado via `prefers-color-scheme: dark` y atributo `data-theme`.

## Scripts clave

- `js/site-nav.js` — Navegación global (NO romper)
- `js/toast.js` — `loftiToast(msg, ms)` global para notificaciones
- `js/modal-trap.js` — Focus trap para modales
- `js/property-explorer.js` — Explorador de propiedades
- `js/calculator-inline.js` — Calculadora de precios

## Formato moneda

```javascript
function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
```

## Modelo de negocio (INVARIABLE)

- $10.000 CLP/mes al ARRENDATARIO (sumado a renta)
- $10.000 CLP/mes al PROPIETARIO (descontado de renta recibida)
- TOTAL: $20.000 CLP/mes por contrato activo = ingreso recurrente
- Venti = gateway de pago SEPARADO (1.30%+IVA débito, 1.60%+IVA crédito). Venti cobra al propietario. NO es ingreso Lofti.
- Lofti NO recauda ni retiene garantías
- Lofti NO es parte del contrato de arriendo (solo propietario + arrendatario firman)
- Lofti es intermediario tecnológico

---

## RESTRICCIONES OBLIGATORIAS

### Prohibiciones absolutas

- **NUNCA** simular integración real Venti — usar adaptadores NOT_CONFIGURED
- **Nunca** decir "listo para producción" mientras Venti, identidad, firma, tratamiento de datos carezcan de evidencia
- **NO** modificar `index_single_page_backup.html`
- **NO** modificar `public/index.html` sin instrucción explícita
- **NO** inventar propiedades, precios, testimonios, estadísticas ni funcionalidades
- **Nunca** almacenar keys o `.env` en entregables, commits, respuestas ni logs
- **NO** usar `type="module"` en scripts — usar IIFE
- **NO** usar `setTimeout` para confirmar pagos/verificación/status

### Diseño y marca

- **Fondos blancos obligatorios**
- **Solo fonts**: Newsreader + Geist + Geist Mono
- **Solo colores token**: burgundy `#6B1518`, oliva `#AEA432`, celeste `#CEDAFF`, crema `#F6F1EA`, tinta `#1F1B19`
- **Assets canon**: SOLO ilustraciones de `img/lofti-editorial/`
- **No** reemplazar fotografías de inmuebles por caricaturas
- **Home hero CONGELADO**: preservar HTML/CSS principal, skyline, gradiente, dimensiones
- **Sin rediseño total de marca**

### Funcionalidad

- Preservar selectores `.aj-*`, `.v15-*`, tabs, filtros Lista/Mapa, calculadora, `js/site-nav.js`
- Control de acceso **SIEMPRE** en servidor (backend)
- Gate por localStorage es solo para demo — acceso real debe ser server-side
- Documentos legales son modelos referenciales, **NO** asesoría legal

### Seguridad

- CSP meta tag en cada página HTML
- Verificaciones y pagos **validados server-side** — nunca con timers de browser
- Cada acción verifica **ownership** y **precondiciones de flujo** server-side
- **Escapar** campos insertados en HTML (prevenir XSS) al conectar datos reales
- `crypto.getRandomValues` preferido sobre `Math.random` para tokens
- Security headers en `vercel.json` (HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)

---

## Pre-producción pendiente

Estos items bloquean operación comercial:

1. Integración real Venti (pagos)
2. Verificación de identidad real
3. Firma electrónica
4. Revisión jurídica de `terminos.html` / `privacidad.html`
5. Reemplazar MemoryStore por Redis/PG en server
6. Protección CSRF en formularios con estado
7. Flujo de recuperación de contraseña
8. CSP como HTTP header (además de meta tag) + SRI en libs externas

## Marco legal chileno referenciado

- Ley 21.719 / 19.628: Protección de datos personales
- Ley 19.496: Protección al consumidor / SERNAC
- Ley 19.799: Documentos y firma electrónica
- Ley 18.101: Arriendo de predios urbanos
- Ley 20.609: No discriminación (Zamudio)
- Ley 20.422: Discapacidad/accesibilidad

## Fases de auditoría completadas (PROMPT MAESTRO)

P1–P10 implementadas y pusheadas. Incluyen: nav redesign, empty states, forms feedback, toast system, inline style consolidation (3 rondas), modal styles, accessibility (labels, ARIA), security/privacy/deploy hardening, legal placeholder pages, footer links, CSP cleanup.
