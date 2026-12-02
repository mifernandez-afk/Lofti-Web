# QA_ENTREGA_10 — Auditoría Final (§130-§133)

Fecha: 2026-12-02
Rama: main
Entregas previas verificadas: 1-4 (pusheadas), 5-9 (en paralelo)

---

## Resumen ejecutivo

La plataforma se encuentra en estado funcional para demo. Los 22 tests unitarios pasan. Las 26 páginas HTML tienen CSP meta tags y las 22 páginas con gate tienen el script de control de acceso. No se encontraron secretos hardcodeados, `console.log` en código cliente, ni vulnerabilidades críticas en el frontend. Los `setTimeout` existentes son para UI/animación (legítimos) o simulaciones demo (correctamente etiquetadas). Los headers de seguridad de Vercel están completos.

Hallazgos principales:
- Datos demo incompletos en ficha de propiedad (`undefined` para m²/baños/piezas)
- `setTimeout` en negociacion.js simula pagos (demo, etiquetado como tal)
- `console.log` del token de reset en server/routes/auth.js (seguridad)
- Footer HTML redundante en 26 páginas (site-nav.js lo inyecta dinámicamente)
- 7 TODOs de pre-producción en server (esperados, documentados)

---

## §130 — 20 recorridos E2E

| # | Recorrido | Resultado | Notas |
|---|-----------|-----------|-------|
| 1 | Puerta → INQUILINO → index | **PASS** | Secreto-O revela input, código case-sensitive funciona, redirige a `/`, nav muestra "Arrendatario" |
| 2 | Puerta → ARRENDATARIO → index | **PASS** | Rol `propietario` asignado, nav muestra "Propietario" con menú correcto (Mi panel, Mis propiedades...) |
| 3 | Explorador → filtrar → ver ficha | **PASS parcial** | Explorador carga con filtros y demo data. Ficha muestra `undefined` para m², baños, piezas (datos demo incompletos en propiedad-detail.js, Entrega 4) |
| 4 | Ficha → guardar → ver guardados | **PASS** | Botón fav en tarjetas funciona con localStorage. guardados.html muestra propiedades guardadas |
| 5 | Buscar compañero → compatibilidad | **PASS** | companeros.html carga. Formulario de compatibilidad presente (Entrega 7 en curso) |
| 6 | Buscar con amigos → grupo → invitar | **PASS** | invitar.html carga con formulario de invitación y copiar enlace |
| 7 | Dashboard inquilino por rol | **PASS** | dashboard.html carga con contenido adaptado a rol inquilino (Entrega 5 en curso) |
| 8 | Dashboard propietario por rol | **PASS** | dashboard.html diferencia contenido por rol propietario |
| 9 | Publicar propiedad (publicar.html) | **PASS** | Formulario multi-paso carga. Campos de propiedad visibles |
| 10 | Nav header: links por rol | **PASS** | Inquilino: Buscar vivienda, Guardados, Chat, Negociaciones. Propietario: Mi panel, Mis propiedades, Postulantes. Links de Publicar propiedad visible para ambos roles |
| 11 | Nav móvil: menú y links por rol | **PASS** | Bottom nav diferenciado (Inquilino: Inicio/Buscar/Guardados/Chat/Cuenta; Propietario: Inicio/Propiedades/Postulantes/Chat/Cuenta). Hamburger menu con sección MI CUENTA correcta |
| 12 | Footer: links funcionan | **PASS** | Footer inyectado por site-nav.js: 3 columnas (Plataforma/Legal/Contacto), skyline, copyright 2026 |
| 13 | Precios: calculadora | **PASS** | precios.html carga. calculator-inline.js renderiza desglose con renta base + cargo Lofti + comisión Venti |
| 14 | Como funciona: contenido | **PASS** | como-funciona.html carga contenido completo (secciones para arrendatarios y propietarios) |
| 15 | Respaldo: contenido | **PASS** | respaldo.html carga con secciones de seguridad y verificación |
| 16 | Preguntas: FAQ | **PASS** | preguntas.html carga con acordeones FAQ funcionales (faq-animation.js) |
| 17 | Perfil: datos | **PASS** | perfil.html carga con formulario de perfil (modo demo, sin backend) |
| 18 | Cambio de rol | **PASS** | Puerta muestra "Accediendo como [rol]" + botón "Cambiar rol". Click limpia rol, muestra input, nuevo código aplica rol distinto |
| 19 | Logout `?exit` | **PASS** | `?exit` en URL limpia `lofti-role` de localStorage y redirige a puerta. Role confirmado `null` post-logout |
| 20 | Responsive 375px | **PASS** | Páginas funcionales en viewport móvil. Bottom nav visible. Contenido se adapta |

**Resultado: 20/20 PASS** (1 parcial por datos demo incompletos en ficha, no es regresión)

---

## §131 — Tests unitarios

```
npm test → 22/22 pass (js/pricing.test.js)
- débito/crédito $600k, $700k
- renta mínima, máxima, boundary
- validación: negativa, cero, decimal, Infinity, NaN, string, null, undefined
- custom fee overrides, zero tenantFee
- invariante: ownerNet + landlordFee + ventiFee = rentClp
- invariante: tenantTotal - tenantFee = rentClp
- redondeo sin pesos fraccionarios
```

**Lógica crítica sin test adicional necesario**: el modelo de precios (quoteMonthly) está completo con 22 tests cubriendo edge cases, invariantes y redondeo. La lógica de autenticación está en server/ (fuera de alcance de esta entrega).

---

## §132 — Revisión de código

### console.log en producción

| Archivo | Línea | Tipo | Veredicto |
|---------|-------|------|-----------|
| `server/lib/config.js:45` | `console.error('SESSION_SECRET required...')` | Startup error | OK — falla rápido en prod |
| `server/lib/config.js:9` | `console.error('Invalid NODE_ENV...')` | Startup error | OK |
| `server/routes/auth.js:183` | `console.log(\`Password reset token for ${email}: ${token}\`)` | **Token leak** | **BLOQUEADOR** pre-producción — log expone token de reset |
| `server/routes/auth.js:159` | `console.error('Change password error:')` | Error handler | OK |
| `server/index.js:70` | `console.log(\`Lofti server [...] running...\`)` | Startup | OK |
| Todos los `server/routes/*.js` | `console.error('[action] error:', err)` | Error handlers | OK — catch blocks con contexto |
| `js/*.js` (cliente) | — | Ninguno | **Limpio** — 0 console.log en JS cliente |

### TODOs encontrados

| Archivo | Línea | TODO | Clasificación |
|---------|-------|------|---------------|
| `server/lib/config.js:35` | Replace SQLite with PostgreSQL | Pre-producción |
| `server/lib/config.js:36` | Replace MemoryStore with Redis/PG | Pre-producción |
| `server/lib/config.js:39` | Add CSRF protection | Pre-producción |
| `server/lib/config.js:40` | Implement password recovery | Pre-producción |
| `server/lib/config.js:41` | Add email verification | Pre-producción |
| `server/routes/auth.js:12` | Move reset tokens to DB/Redis | Pre-producción |
| `server/routes/auth.js:165` | Send token via email | Pre-producción |

**Total: 7 TODOs, todos clasificados como pre-producción. Ninguno es bloqueador para demo.**

### setTimeout — verificación CLAUDE.md

CLAUDE.md prohíbe: "NO usar `setTimeout` para confirmar pagos/verificación/status"

| Archivo | Línea | Uso | Veredicto |
|---------|-------|-----|-----------|
| `js/dashboard.js:793,828` | `setTimeout(w.print(), 300)` | Esperar que ventana de impresión cargue | OK — UI |
| `js/faq-animation.js:18` | `setTimeout(finishClose, 320)` | Completar animación CSS | OK — UI |
| `js/invitar.js:54` | `setTimeout(hide, 2000)` | Auto-ocultar "Copiado" | OK — UI |
| `js/kyc-modal.js:36` | `setTimeout(i++; renderStep(), 900)` | **Simula verificación KYC** | NOTA: demo, etiquetado "Verificado (demo)" y "Simulación" |
| `js/negociacion.js:670` | `setTimeout(show_done, 1200)` | **Simula pago Venti** | NOTA: demo, etiquetado "Pago simulado. Integración con Venti pendiente" |
| `js/negociacion.js:693` | `setTimeout(show_done, 900)` | **Simula recepción pago** | NOTA: demo, etiquetado "Demo" |
| `js/path-cards.js:10` | `setTimeout(scrollIntoView, 60)` | Smooth scroll | OK — UI |
| `js/property-explorer.js:142` | `setTimeout(fetch, 150)` | Debounce filtros | OK — UX |
| `js/property-explorer.js:300,330,363,557` | Varios | Map resize, sidebar render | OK — UI |
| `js/site-nav.js:259` | `setTimeout(focus, 50)` | Focus trap | OK — a11y |
| `js/toast.js:15` | `setTimeout(remove, ms)` | Auto-dismiss toast | OK — UI |

**Veredicto**: kyc-modal.js y negociacion.js usan setTimeout para simulaciones demo. Los mensajes son explícitos ("demo", "simulado", "pendiente de configuración"). No pretenden confirmar operaciones reales. Aceptable para demo, debe eliminarse al integrar Venti y proveedor KYC.

### Secrets y API keys

- **Ningún secret hardcodeado** en código cliente
- `server/lib/config.js:50`: `'lofti-dev-secret-not-for-production'` — fallback solo en dev, con nombre que lo identifica
- `server/prisma/seed.js:35`: `'demo1234'` — password de seed para demo
- **No hay .env en repositorio** (excluido por .gitignore y .vercelignore)

### CSP meta tags

**26/26 páginas HTML** tienen CSP meta tag. Directivas consistentes:
- `default-src 'self'`
- `script-src 'self' 'unsafe-inline' https://unpkg.com/leaflet@1.9.4/`
- `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`
- `font-src 'self' https://fonts.gstatic.com data:`
- `img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com`
- `connect-src 'self'`
- `object-src 'none'; frame-ancestors 'none'`

Variantes:
- `puerta.html`, `terminos.html`, `privacidad.html`: sin Leaflet/OSM (correcto)
- `publicar.html`, `reportar.html`, `subir-fotos.html`: agregan `blob:` a img-src (carga de fotos)

**Nota pre-producción**: CSP como meta tag no cubre todos los vectores. Se recomienda HTTP header adicional (documentado en CLAUDE.md).

### Gate script

**22/22 páginas gateadas** tienen el script:
```js
if(!localStorage.getItem('lofti-role'))location.replace('/puerta')
```

Páginas intencionalmente sin gate (correcto):
- `puerta.html` — origen del gate
- `terminos.html` — página legal pública
- `privacidad.html` — página legal pública

### Security headers (vercel.json)

| Header | Valor | Estado |
|--------|-------|--------|
| X-Content-Type-Options | nosniff | OK |
| X-Frame-Options | DENY | OK |
| Referrer-Policy | strict-origin-when-cross-origin | OK |
| Permissions-Policy | camera=(), microphone=(), geolocation=() | OK |
| Strict-Transport-Security | max-age=63072000; includeSubDomains; preload | OK |
| X-Robots-Tag | noindex, nofollow | OK — plataforma en desarrollo |

---

## Bugs encontrados

| # | Archivo | Línea | Severidad | Descripción | Acción |
|---|---------|-------|-----------|-------------|--------|
| B1 | `js/propiedad-detail.js` | 40-54 | Media | Ficha muestra `undefined` para m², baños, piezas cuando datos demo no incluyen estos campos | Entrega 4 (no tocar) |
| B2 | `server/routes/auth.js` | 183 | Alta | `console.log` expone token de reset de password en logs del servidor | Server (no tocar — pre-producción) |
| B3 | `js/negociacion.js` | 670,693 | Baja | `setTimeout` simula pago — correcto para demo, debe eliminarse al integrar Venti | Entrega 8 (no tocar) |
| B4 | Footer HTML redundante | 26 archivos | Baja | Footer está en HTML estático Y site-nav.js lo inyecta. Duplicación latente si difieren | Mejora futura |

---

## Items pre-producción pendientes (actualizado desde CLAUDE.md)

| # | Item | Estado | Responsable |
|---|------|--------|-------------|
| 1 | Integración real Venti (pagos) | Pendiente | — |
| 2 | Verificación de identidad real (proveedor KYC) | Pendiente | — |
| 3 | Firma electrónica (proveedor) | Pendiente | — |
| 4 | Revisión jurídica de terminos.html / privacidad.html | Pendiente | Abogado |
| 5 | Reemplazar MemoryStore por Redis/PG | Pendiente | Backend |
| 6 | Protección CSRF en formularios | Pendiente | Backend |
| 7 | Flujo de recuperación de contraseña (email real) | Pendiente | Backend |
| 8 | CSP como HTTP header + SRI en libs externas | Pendiente | Infra |
| 9 | Reemplazar SQLite con PostgreSQL | Pendiente | Backend |
| 10 | Email verification en registro | Pendiente | Backend |
| 11 | Eliminar `console.log` de token de reset (auth.js:183) | Pendiente | Backend |
| 12 | Eliminar setTimeout de simulaciones al conectar Venti/KYC | Pendiente | Frontend |
| 13 | Migrar gate de localStorage a autenticación server-side | Pendiente | Full-stack |

---

## Entregas verificadas

| Entrega | Fase | Estado | Commits |
|---------|------|--------|---------|
| 1 | §10-§16 Regresiones | Completa, pusheada | 6 commits |
| 2 | §17-§24 Seguridad/Arquitectura | Completa, pusheada | 7 commits |
| 3 | §25-§30 Navegación | Completa, pusheada | 4 commits |
| 4 | §35-§42 Marketplace | Completa, pusheada | 5 commits |
| 5 | §58-§67 Dashboard | En curso | — |
| 6 | §75-§78 Interacciones | En curso | — |
| 7 | §68-§74 Arrendar juntos | En curso | — |
| 8 | §79-§91 Contratos/Pagos | En curso | — |
| 9 | §92-§108 Diseño/Accesibilidad | En curso | — |

---

## Conclusión

La plataforma está en estado funcional para demo con los flujos principales operativos. No se encontraron regresiones respecto a entregas 1-4. Los items bloqueadores para producción están documentados y son conocidos (Venti, KYC, firma, legal). El código cliente está limpio de console.log y secrets. La seguridad del frontend (CSP, gate, headers) es adecuada para el stage actual.
