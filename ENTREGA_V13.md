# Entrega V13 — primera tanda

Fecha: 20 de diciembre de 2026. Rama `main`, **sin commitear y sin desplegar**.
`npm test`: 243 pruebas, 0 fallos (eran 228; se añadieron 15).

Fuentes usadas: `CLAUDE.md`, la auditoría `Lofti_Auditoria_V12.pdf` (9 páginas,
leída entera) y el encargo recibido de la sesión anterior. **El texto completo
del PROMPT MAESTRO V13 no estaba disponible en esta sesión**: no está en el
repositorio ni en la carpeta de notas compartidas, y el encargo solo resume sus
cuatro primeros puntos. Todo lo de abajo sale del V12 y de ese resumen; las
secciones del V13 que solo se nombran (portada de tres recorridos, rediseño de
Mensajes, publicar, arrendar juntos, pasada WCAG) quedan sin empezar, al final
de este documento.

---

## Hallazgos corregidos

### P0 — Un chat podía abrir el caso de otra persona

**Dónde:** `js/mensajes.js`, `solicitudDe()` · `js/demo-service.js`.

`solicitudDe` buscaba la postulación por propiedad y tomaba la primera
coincidencia. Con tres interesados en el mismo aviso, los tres hilos llevaban
al mismo `negociacion.html?caso=app-2`.

**Corrección.** La resolución se movió a
`LOFTI_DEMO_SERVICE.applicationForConversation(conversación)`, que exige las
cuatro condiciones a la vez: el aviso coincide, las dos partes de la
postulación participan en el hilo, y quien mira es una de ellas. Si quedan dos
candidatas no hay vínculo y la cabecera no lleva acción. Un `applicationId`
explícito en la conversación manda sobre la deducción y aun así se comprueba:
uno que apunte a otro aviso o a terceros no abre nada. Único matiz añadido: una
postulación rechazada y otra nueva de la misma persona en el mismo aviso no son
ambigüedad, se toma la vigente.

`js/mensajes.js` ya no consulta postulaciones: recibe `applicationId` resuelto
en el modelo de vista y solo lo pinta.

**Pruebas:** 12 nuevas en `js/demo-service.test.js`, los once casos del encargo
más el de `applicationId` explícito.

**Comprobado en navegador** (390 px, sesión DEMO como dueña, los cuatro hilos):

| Hilo | Antes | Ahora |
|---|---|---|
| Javiera Rojas · Santiago Centro | `app-2` | `app-3` |
| Martín Soto · Santiago Centro | `app-2` | `app-2` |
| Ignacio Flores · Santiago Centro (solo consultó) | `app-2` | sin enlace |
| Martín Soto · Ñuñoa (contrato vigente) | — | sin enlace |

En producción los permisos se validan en el servidor
(`server/middleware/auth.js`, `requireApplicationAccess`). Esto era un error de
destino en la demostración; no hubo exposición de datos reales.

### P0 — Las tarifas vivían repartidas por el código

**Dónde:** `js/pricing.js` y su gemelo `js/pricing-core.mjs`, más once sitios
que escribían `10000` a mano.

**Corrección.** `ESCENARIOS_TARIFA` y `ESCENARIO_TARIFA_ACTIVO` son ahora la
única fuente:

| id | Inquilino | Propietario | Estado |
|---|---|---|---|
| `ambas-partes` | $10.000 | $10.000 | **activo** |
| `suscripcion-propietario` | $0 | $14.000 | hipótesis del modelo v4 |

El escenario por omisión **no se cambió**: la decisión es de las fundadoras.
Para ver el otro en la demostración basta cambiar esa constante.

Consumidores reconectados: `js/dashboard.js`, `js/arrendar-juntos.js`,
`js/calculator-inline.js`, `js/contratos.js`, `js/lofti-docs.js`,
`js/propiedad-detail.js`, `js/negociacion.js` y el guion en línea de
`demo.html`. Para el texto fijo del HTML se añadió `pintarTarifas`, que rellena
cualquier elemento con `data-tarifa="inquilino|propietario|total"`; el número
que trae el HTML queda como respaldo sin JavaScript. Marcados así:
`precios.html` (texto, desglose y los dos metadatos, de los que se quitó la
cifra), `preguntas.html` y `companeros.html`.

No se inventó ninguna comisión de proveedor: la de Venti sigue siendo 1,30 %
débito y 1,60 % crédito más IVA, y sigue sin ser ingreso de Lofti.

**Comprobado de punta a punta.** Con la constante en
`suscripcion-propietario`, `/precios` pasó a «paga el inquilino $600.000, tarifa
inquilino $0, tarifa propietario $14.000, recibe $576.718» y la ficha del aviso
21 a «arriendo $390.000 + tarifa Lofti $0 + gastos comunes $50.000 =
$440.000/mes». Revertido después.

**Pruebas:** 3 nuevas en `js/pricing.test.js`, una de ellas fija el escenario
activo para que nadie lo cambie sin querer.

### P1 — Ayuda, preguntas y reportar perdían el margen lateral

**Dónde:** `styles.css`, `.pg-compacta section`.

`padding: 22px 0 28px` pisaba el `padding-inline` de `.shell` y el título
empezaba en x = 0. Pasó a `padding-block`, que no toca el eje horizontal.
También `:first-child`, `.ayuda-intro` y `.v9-header`, por consistencia.

**Comprobado** a 320, 360 y 390 px: título y primer párrafo en x = 16 en las
tres rutas, sin margen duplicado en `reportar` (que lleva el `.shell` dentro de
la sección) y sin desborde horizontal.

### P1 — En precios la cifra tocaba su rótulo

**Dónde:** `precios.html`, `styles.css`.

`justify-content: space-between` sin `gap` dejaba 0 px entre concepto y monto.
Las filas pasaron a dos columnas (`minmax(0,1fr) auto`) con 12 px fijos. Por
debajo de 420 px solo la fila del neto se apila, que es lo que pedía el V12:
es la cifra que se recuerda y su rótulo el más largo.

**Comprobado** a 320, 360, 390, 414, 768, 1024, 1440 y 1920 px: 12 px en los
cuatro conceptos, neto apilado en móvil, sin desborde. Falta 834 px.

### P1 — «Necesita tu atención» quedaba fuera de pantalla

**Dónde:** `dashboard.html`, `js/dashboard-pendientes.js`, `styles.css`.

El bloque de resumen ocupa una pantalla entera en teléfono, así que el título
empezaba a 869 px del borde superior como dueña y a 954 px como inquilino.

**Corrección**, solo en pantalla estrecha (≤ 900 px): la sección se mueve en el
DOM justo debajo del resumen de pago —se mueve el nodo y no se reordena con
`order`, para que el orden visual y el del teclado sigan coincidiendo—, y se
ve la tarea más urgente con un botón «Ver los N pendientes» para el resto. En
escritorio vuelve a su sitio, se muestra entera y las dos columnas se
conservan.

**Comprobado:**

| Vista | Título antes | Título ahora |
|---|---|---|
| Dueña · 390 px | 869 px | 548 px |
| Inquilino · 320 px | 954 px | 522 px |
| Dueña · 360 px | — | 500 px |
| Dueña · 1440 px | dos columnas | dos columnas, lista entera, sin botón |

El botón abre las tres tarjetas y deja el foco en el primer enlace recién
mostrado.

### P2 — Las franjas de color «se ven muy IA»

**Dónde:** `styles.css`, `.dash-pend-item` y `.v15-method-attribution`.

Fuera la barra lateral de 3 px y el fondo teñido de los avisos del panel
(celeste, naranja, rojo, más `--brand-tint` en el urgente y en el vencido), y
fuera la barra oliva del crédito del estudio en `companeros`. El razonamiento
que las defendía decía en la misma frase que el texto siempre indica qué es:
cada aviso trae escrito qué pasa y cuándo vence, así que el color no añadía
información. Las clases siguen existiendo y ya no pintan nada; jerarquiza el
orden por urgencia. No se sustituyeron por otro adorno.

**Comprobado:** el aviso urgente del inquilino sale con borde de 1 px y fondo
blanco, y el bloque de Damián sin franja.

### P2 — Las tres tarjetas del resumen de cobros no casaban

**Dónde:** `styles.css`, `.pay-summary-card`.

Un bloque tardío daba a la primera alineación izquierda, fondo crema y cifra de
2 rem, mientras las otras dos quedaban centradas, blancas y a 1,5 rem. Ahora
las tres comparten alineación izquierda, fondo blanco y 1,5 rem; la principal
solo se distingue por el borde y, en móvil, por ocupar el ancho. De paso, su
cifra pasó de `var(--mono)` a `var(--sans)`: apuntaban al mismo sitio, pero el
nombre contradecía la regla de que Geist Mono nunca va en dinero.

**Comprobado** a 390 px: las tres a la izquierda, blancas, 20 px, Geist.

---

## Qué queda sin hacer

Nada de esto se empezó. Las cuatro primeras son secciones del V13 cuyo texto no
tuve.

| | Qué | Por qué queda fuera |
|---|---|---|
| P1 | **Portada de tres recorridos** (§11). Entre el hero y el skyline no hay nada: `index.html` solo tiene el hero y un carrusel «Recién publicadas» con `hidden`. Eso deja ~250 px en blanco a 1920×1080 y contradice a `CLAUDE.md`, que anuncia tres secciones. | Hay que escribir copy nuevo, y la tarjeta «Tengo una propiedad» lleva un `PENDIENTE DE VALIDACIÓN COMERCIAL` que sigue abierto con la dueña. Antes de decidir, comprobar quién lee `data-carrusel="8"`. |
| P1 | **Menú incoherente entre roles** (`js/site-nav.js`). Tres juegos disjuntos que comparten URL: la misma página se renombra al cambiar de lado, al inquilino le faltan Contratos y Cobros —que ya existen y ya distinguen el rol—, y al propietario le desaparecen las páginas públicas. | `js/site-nav.js` está marcado «NO romper». Rehacerlo como tronco común más añadidos por rol exige probar los dos roles y el público entero. |
| P2 | **Rediseño de Mensajes** y de los dos paneles, publicar, arrendar juntos. | Sin el texto del V13. `mensajes.html` es la referencia visual que la dueña aprobó: su layout se ancla a `100dvh` con `--alto-barra` y la lista se desplaza por dentro. `negociacion` hace lo contrario a propósito (§36). Si se unifican, hay que borrar una de las dos reglas, no dejarlas peleando. |
| P2 | **Pasada WCAG 2.2 AA.** | Sin el texto del V13. Lo comprobado aquí es desborde, errores de consola y posición, no contraste medido ni lectores de pantalla. |
| P3 | **Damián flota en `companeros`.** La imagen es 456×1024 y la columna de texto a su lado mide 54 px de alto frente a 248 px de la figura. | Es proporción, no espaciado. El personaje es del elenco aprobado: se recoloca o se recorta su caja, no se sustituye. |
| P3 | **El catálogo demo no vive en las cinco comunas.** `js/demo-fixtures.js` reparte en Ñuñoa, Santiago, Providencia, Macul y Las Condes, sin nada en Estación Central ni Independencia. | Mover una propiedad de comuna arrastra dirección y precio. Es decisión de la dueña. |

---

## Qué se tocó

`js/`: `mensajes.js`, `demo-service.js`, `demo-service.test.js`, `pricing.js`,
`pricing-core.mjs`, `pricing.test.js`, `dashboard.js`,
`dashboard-pendientes.js`, `arrendar-juntos.js`, `calculator-inline.js`,
`contratos.js`, `lofti-docs.js`, `propiedad-detail.js`, `negociacion.js`.
Raíz: `styles.css`, `CLAUDE.md`, `precios.html`, `preguntas.html`,
`companeros.html`, `demo.html` y el `?v=` de las 31 páginas.

**Caché.** `styles.css` subió de 60 a 63 y cada archivo tocado subió su propia
versión, todo en el mismo cambio. No queda ninguna referencia a una versión
anterior.

**No se tocó** `index_single_page_backup.html`, `public/index.html`, ni la
paleta, las tipografías o las ilustraciones. No se simuló ninguna integración
con Venti. La estética del buscador quedó intacta.

## Skills

Ninguno de `impeccable`, `hallmark` ni `ponytail` se cargó como paquete. El
trabajo siguió el criterio de ponytail —el cambio más pequeño que resuelve el
problema entero, con su prueba— porque está activo como modo de sesión. Los
otros dos están pensados para diseñar páginas nuevas, y esta tanda son
correcciones sobre un diseño existente con reglas de marca ya fijadas.
