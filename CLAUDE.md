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
- **Ilustraciones pendientes**: `ILUSTRACIONES_PENDIENTES.md`. No rellenar un
  hueco con un personaje genérico que altere el elenco aprobado
- **Mapa**: MapLibre GL JS 5.6.0 (BSD-3), alojado en `vendor/`, sobre teselas
  vectoriales de OpenFreeMap. Estilo propio `map/lofti-light.json`, fork de
  Positron. Único origen externo del sitio: `tiles.openfreemap.org`. Licencias y
  atribución en `map/LICENCIAS.md`. OpenFreeMap no ofrece acuerdo de nivel de
  servicio: el buscador funciona sin mapa y la lista es la vista principal.
- **Fonts**: alojadas en `fonts/` (SIL OFL 1.1), no Google Fonts — Newsreader
  (display) y Source Sans 3 (sans/UI). `--mono` apunta a `--sans`: no hay familia
  monoespaciada. Detalle y origen en `fonts/LICENSES.md`.
- **Iconos**: Phosphor (MIT), solo de `img/lofti-editorial/`

## Arquitectura de páginas

- `puerta.html` — Gate de acceso. El campo se ve desde el principio, dentro de un
  `<form>` con botón «Entrar a la demo». No hay botón secreto ni indicador «En desarrollo».
- `index.html` — Landing/demo principal
- 24 páginas internas (como-funciona, vivienda, precios, dashboard, perfil, etc.)
- `public/index.html` — Coming soon page (público/desplegado)
- `index_single_page_backup.html` — Backup, NO MODIFICAR
- `terminos.html`, `privacidad.html` — Placeholders legales

## Sistema de acceso (gate)

El gate NO es autenticación. Solo elige una de las tres experiencias ficticias.
El control de acceso real es y sigue siendo responsabilidad del servidor
(`server/middleware/auth.js`).

- Gate centralizado en `js/gate.js`, cargado de forma síncrona en `<head>` de cada
  página privada. No duplicar el script en línea en cada HTML.
- Códigos de acceso. No distinguen mayúsculas ni espacios de sobra:
  `startFromCode` hace `trim().toUpperCase()`. En un teléfono el teclado
  escribe «Demo» y exigir «DEMO» exacto hacía la clave casi imposible.

| Código | Rol | Escenario | Dataset |
|---|---|---|---|
| `DEMO` | se elige en la puerta | cuenta con actividad | `ds-activity` |

- `DEMO` es la **única** clave. No trae rol, así que la puerta pregunta
  «Inquilino» o «Dueño de departamento» antes de redirigir. Los dos caen en
  `ds-activity`: es la misma cuenta vista por los dos lados.
- `INQUILINO`, `ARRENDADOR` y `NUEVA` fueron eliminados: eran cuatro claves para
  dos vistas de la misma cuenta. `ds-blank` quedó **sin forma de entrar desde la
  puerta**; sigue definido para quien guardó esa sesión antes y para que `?exit`
  la borre.
- Cambiar de lado no pasa por la puerta: el menú de cuenta ofrece «Ver como
  propietario» / «Ver como inquilino», que llama a `LOFTI_SESSION.setRole` y
  recarga. Volver a la puerta obligaba a escribir la clave otra vez.

- `ARRENDATARIO` fue eliminado como código. Terminología: arrendatario e inquilino
  son la misma persona (quien arrienda); arrendador y propietario también. En la
  interfaz se usa «Inquilino» y «Propietario»; en documentos legales, la
  terminología contractual.
- Sesión en `localStorage` como `lofti.session.v1`:
  `{ v, mode, role, scenario, datasetId, userId, startedAt }`.
  `lofti-role` se mantiene en sincronía solo por compatibilidad.
- Salir: `?exit` en URL borra una lista explícita de claves demo y redirige a
  puerta. Nunca un barrido por prefijo `lofti*`.

## Capa de datos demo

Cuatro módulos IIFE, en este orden de carga (después de `js/pricing.js` y antes
de `js/api.js`):

1. `js/demo-fixtures.js` — datos ficticios iniciales, fechas relativas al momento
   de inicialización. Fuente única del catálogo y de las historias demo.
2. `js/demo-state.js` — `LOFTI_DEMO` (máquina de estados del recorrido de
   `demo.html`, clave `lofti.demo.flow.v1`) y `LOFTI_DEMO_STORE` (datasets
   versionados, claves `lofti.demo.<datasetId>.v2`).
3. `js/demo-session.js` — `LOFTI_SESSION`: modo, rol, escenario, usuario, dataset.
4. `js/demo-service.js` — `LOFTI_DEMO_SERVICE`: toda operación demo y los montos
   vía `quoteMonthly`. Nunca duplicar cálculos económicos fuera de aquí.

Reglas:

- Los dos roles de `DEMO` comparten `ds-activity`. Lo que escribe uno lo ve el
  otro al cambiar de rol, y persiste al recargar.
- `ds-blank` está aislado: reiniciar un escenario no afecta al otro. Las pruebas
  entran a él escribiendo la sesión (`entrarEnBlanco`), no por la puerta.
- En modo demostración `js/api.js` bloquea TODA llamada a `/api/`. Ninguna página
  debe usar el backend real como respaldo de una acción demo, ni mostrar datos
  ficticios ante un error del servidor.
- Un 401 del backend real no cierra una sesión de demostración.
- Pruebas: `npm test` (incluye `js/demo-service.test.js`).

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
--muted: #5C5349
--line: #E6DED4
--line-strong: #D5CABD
--success: #3F6B2A
--warning: #A45A12
--danger: #A3261E
```

**Sin modo oscuro.** `color-scheme: only light` en `:root` y
`<meta name="color-scheme" content="light">` en cada página. Se quitaron los
bloques `prefers-color-scheme: dark` y los de `[data-theme="dark"]`, que nadie
activaba. Lofti es una experiencia clara en cualquier sistema operativo.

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

### Dónde viven las tarifas

`ESCENARIOS_TARIFA` y `ESCENARIO_TARIFA_ACTIVO`, en `js/pricing.js` (y su
gemelo `js/pricing-core.mjs`). Son la única fuente de las dos cifras. Ninguna
página escribe un monto de tarifa a mano: en JavaScript se lee
`window.LOFTI_TARIFAS.vigente()`, y en HTML fijo se marca el sitio con
`data-tarifa="inquilino|propietario|total"`, que `pintarTarifas` rellena al
cargar. El número que trae el HTML es solo el respaldo sin JavaScript.

Dos escenarios conviven y solo uno está activo:

| id | Inquilino | Propietario | Estado |
|---|---|---|---|
| `ambas-partes` | $10.000 | $10.000 | **vigente** |
| `suscripcion-propietario` | $0 | $14.000 | hipótesis del modelo v4 |

El segundo es una hipótesis, no una decisión: la toman las fundadoras. Para
verlo en la demostración se cambia `ESCENARIO_TARIFA_ACTIVO` y nada más. **No
cambiar el escenario por omisión sin instrucción explícita de la dueña.**

---

## RESTRICCIONES OBLIGATORIAS

### Prohibiciones absolutas

- **NUNCA** simular integración real Venti — usar adaptadores NOT_CONFIGURED
- **Nunca** decir "listo para producción" mientras Venti, identidad, firma, tratamiento de datos carezcan de evidencia
- **NO** modificar `index_single_page_backup.html`
- **NO** modificar `public/index.html` sin instrucción explícita
- **NO** inventar propiedades, precios, testimonios, estadísticas ni funcionalidades
  como si fueran reales. Sí se autorizan datos ficticios para las tres experiencias
  demo, siempre etiquetados y aislados en `js/demo-fixtures.js`
- **Nunca** almacenar keys o `.env` en entregables, commits, respuestas ni logs
- **NO** usar `type="module"` en scripts — usar IIFE
- **NO** usar `setTimeout` para confirmar pagos/verificación/status

### Diseño y marca

- **Fondos blancos obligatorios**
- **Fonts** (servidas desde `fonts/`, las cuatro SIL OFL 1.1): Geist para
  interfaz, titulares de aplicación y montos (`--sans`); Newsreader solo para
  frases editoriales (`--display`); Geist Mono solo para referencias y códigos
  (`--code`), nunca para dinero; Source Sans 3 como respaldo, no se descarga.
  Decisión V7; anula la regla anterior de dos familias
- **Solo colores token**: burgundy `#6B1518`, oliva `#AEA432`, celeste `#CEDAFF`, crema `#F6F1EA`, tinta `#1F1B19`
- **Assets canon**: SOLO ilustraciones de `img/lofti-editorial/`
- **No** reemplazar fotografías de inmuebles por caricaturas
- **Home hero descongelado** por decisión V7. Se conservan el skyline y el
  gradiente; el texto, las acciones y el reparto son nuevos. La portada tiene
  ahora tres secciones: hero, tres caminos y recorrido de ocho estaciones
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
