# Lofti — Entrega del rediseño integral

Rama: `rediseno-integral`. Base: `main` (`bd34fb7`).
Diez commits, 64 archivos, +9.232 / −2.822 líneas.

Este documento responde punto por punto a los quince entregables pedidos en
el §41 del encargo. Dice dónde está cada uno y en qué estado quedó. Donde
algo no se hizo, lo dice en lugar de darlo por hecho.

---

## Los quince entregables

| # | Entregable | Dónde | Estado |
|---|---|---|---|
| 1 | Código corregido en una rama de trabajo | `rediseno-integral`, 10 commits | Entregado. Sin fusionar a `main` y sin desplegar. |
| 2 | Archivos de estado demo centralizado | `js/demo-fixtures.js`, `js/demo-state.js`, `js/demo-session.js`, `js/demo-service.js` | Entregado. |
| 3 | Experiencias INQUILINO, ARRENDADOR y DEMO | Códigos en `puerta.html`; recorridos en `QA_ESCENARIOS.md` | Entregado y recorrido en navegador. |
| 4 | Comparación tipográfica renderizada | `lab-tipografia.html`; captura en `img/entrega/comparacion-tipografica.jpg` | Entregado. |
| 5 | Comparación visual antes y después | `img/entrega/antes-*.jpg` y `despues-*.jpg` | Entregado. Cuatro pantallas. |
| 6 | Nuevo mapa integrado | `map/`, `vendor/maplibre-gl.js`, `map/LICENCIAS.md` | Entregado. Viabilidad confirmada: MapLibre BSD-3 sobre OpenFreeMap. |
| 7 | Capturas de las pantallas principales | `img/entrega/escritorio-*.jpg` | Completo: las 27 páginas, más el panel del propietario. |
| 8 | Capturas de escritorio y móvil | `escritorio-*.jpg` a 1440 px y `movil-*.jpg` a 390 px | Completo: 28 y 28. |
| 9 | Informe de pruebas funcionales | `QA_ESCENARIOS.md`, escenarios A, B y C | Entregado. |
| 10 | Informe de pruebas de seguridad | `QA_ESCENARIOS.md`, escenario D | Entregado, con el alcance acotado que allí se declara. |
| 11 | Registro de errores y correcciones | Más abajo, y el detalle de la última ronda en `QA_ESCENARIOS.md` | Entregado. |
| 12 | Lista de archivos modificados | Más abajo | Entregado. |
| 13 | Actualización de documentación | `CLAUDE.md`, `map/LICENCIAS.md`, `fonts/LICENSES.md`, este archivo | Entregado. |
| 14 | Limitaciones pendientes | Más abajo y en `QA_ESCENARIOS.md` | Entregado. |
| 15 | Vista previa navegable | `npx serve . -p 8080` | Entregado. Local. Sin despliegue. |

Las 27 páginas del sitio quedan capturadas en las dos medidas, más el panel del
propietario, que es una pantalla distinta de la del inquilino aunque comparta
archivo. Son 56 capturas. Recorrerlas una por una no fue trámite: aparecieron
cuatro defectos más, anotados abajo.

---

## 11. Registro de errores y correcciones

Cada commit lleva en su mensaje el detalle de lo que corrigió. Resumen por
ronda:

| Commit | Ronda | Qué corrigió |
|---|---|---|
| `1362d63` | R1 | Capa de datos demo centralizada. Tres códigos de acceso en vez de dos. `ARRENDATARIO` eliminado como código por ambiguo. |
| `4ff8dc1` | R2 | Tipografía a Source Sans 3 alojada localmente. Navegación por rol. Color por función en vez de burdeos en todo. |
| `f5298da` | R2 | Borde de acento que se salía de las esquinas redondeadas. Padding lateral del pie. |
| `6216563` | R3 | Chat que no guardaba. Recorrido de postulación. Panel del inquilino con datos reales del dataset. |
| `be9099d` | R4 | Interesados, negociación, contrato y pasarela, con los montos del §26. |
| `4348186` | R5 | Publicación por pasos con guardado real. Propiedades del propietario. Mantención. |
| `d00d068` | R6 | Mapa: Leaflet sobre teselas de terceros reemplazado por MapLibre sobre OpenFreeMap, con estilo propio. |
| `008fd24` | R7 | Home rehecha. Textos al castellano de Chile. Enlaces del pie que no llevaban a ninguna parte. |
| `1d787cf` | R8 | Sistema de componentes: dos niveles de elevación en vez de 64 sombras sueltas. Escala de espaciado. Cristal, rebotes y gradientes muertos fuera. |
| `d875876` | R9 | Diez defectos encontrados recorriendo la aplicación. Detalle en `QA_ESCENARIOS.md`. |
| (esta entrega) | R10 | Veintidós defectos más, encontrados al armar los entregables. Abajo. |

### Encontrados al armar esta entrega (R10)

1. **`contratos.html` no mostraba ningún contrato y acusaba un error de red.**
   `js/contratos.js` seguía pidiendo `/api/contracts` al backend real. En
   demostración esa llamada está bloqueada, así que la página mostraba «Sin
   contratos» y el aviso «Error al cargar contratos. Verifica tu conexión.»
   —con un contrato vigente en el dataset y el panel mostrándolo. Es el mismo
   defecto de familia que el cierre de sesión de R9: código anterior al
   rediseño que todavía hablaba con el servidor. Ahora lee del servicio demo.
2. **Contrato inventado dentro de `js/contratos.js`.** El respaldo de esa
   llamada era un contrato escrito a mano con RUT falsos
   (`12.345.678-9`, `98.765.432-1`), nombres completos inventados y una renta
   de $350.000 que no es la del dataset. Eliminado. Donde el dataset no tiene
   RUT, ahora dice «No aplica (demostración)», como ya hacía el panel.
3. **`notificaciones.html` decía «Sin notificaciones» con la campana
   encendida.** Mismo origen: `js/notificaciones.js` pedía
   `/api/notifications`, la llamada quedaba bloqueada y el `catch` pintaba la
   lista vacía. La campana de la navegación sí lee del servicio demo, así que
   mostraba el contador y la página lo desmentía. Ahora las dos leen de lo
   mismo. `markNotificationsRead` acepta un id para marcar una sola.
4. **`lab-tipografia.html` se apretaba a 1440 px.** Cuatro maquetas completas
   en columnas de 360 px: la navegación se partía en tres líneas y los botones
   se encimaban. No se comparaba tipografía, se comparaba un desarme. Ahora
   son dos columnas de 720 px.

### Encontrados al capturar las 27 páginas

5. **Los enlaces con `.html` y parámetro se rompían.** `propiedad.html?id=20`
   terminaba en «No encontramos esta vivienda»: con `cleanUrls` activo el
   servidor redirige a la ruta sin `.html` y el servidor de desarrollo pierde
   la consulta en ese salto. Afectaba a la ficha de propiedad desde el panel,
   desde Guardados y desde Publicar, y a los enlaces a registro, a mensajes y
   a un grupo de Arrendar juntos. Ahora se enlaza directo a la ruta limpia:
   un salto menos y funciona igual en los dos lados.
6. **Fechas en formato de base de datos a la vista.** Las notificaciones
   decían «Tu próximo pago vence el 2027-01-05» y «Visita agendada para el
   2026-12-11». El resto del sitio escribe «5 de enero de 2027».
7. **`reviews.html` mostraba cinco valoraciones inventadas sin decirlo.**
   Nombres, textos, fechas, un promedio de 4,2 y una distribución de
   estrellas, presentados como si fueran reales. El §3 autoriza datos
   ficticios, pero etiquetados. Lleva la marca de demostración.
8. **Tildes faltantes en texto visible, en nueve archivos.** «Dano
   estructural», «Filtracion / humedad», «Problema electrico», «Escribe tu
   valoracion», «revision juridica», «Este documento abordara», «La primera
   sera la portada», «Marcar todo como leido», «podran votar». La ronda 9
   había barrido el HTML con una lista de palabras; esta vez el barrido se
   calibró con las palabras que el propio proyecto ya escribe bien, que es lo
   que debió hacerse antes.

### Encontrados al revisar las capturas

9. **`demo.html` estaba rota entera.** El guion de la página se ejecutaba
   antes que `js/demo-state.js`, que se carga con `defer`: `LOFTI_DEMO` no
   existía todavía y el recorrido moría en su primera línea con
   `ReferenceError`. Quedaban a la vista el título y los dos botones de
   perfil, y nada más: ni los cinco pasos, ni la propiedad, ni los montos.
   Se veía como una página terminada, y por eso la captura no delató nada.
   Ahora el guion espera a `DOMContentLoaded`, que ocurre después de los
   `defer`. `puerta.html` tiene un guion en línea parecido, pero ahí las
   dependencias se cargan sin `defer` justo antes, así que no tenía el
   problema.
10. **Dos RUT inventados en `perfil.html`.** `19.876.543-2` para la persona
    ficticia del inquilino y `12.345.678-9` para la del propietario. Son RUT
    con forma válida que pueden pertenecer a alguien real. El panel y los
    contratos ya decían «No aplica (demostración)»; ahora el perfil también.
11. **`404.html` no llevaba encabezado.** Era la única de las 28 páginas sin
    la navegación del sitio: texto centrado y el pie. Ahora monta
    `#site-header` como las demás. Sin sesión pinta los enlaces públicos, que
    es lo que corresponde: un 404 tiene que verse sin haber entrado por la
    puerta.

12. **«✓ Verificado» en el perfil, sin verificación detrás.** La insignia
    aparecía junto al nombre en las dos cuentas ficticias. Decía que una
    comprobación de identidad ocurrió, cuando no existe el mecanismo que la
    haría: la verificación real es el bloqueo 2 de la lista de
    pre-producción. Fuera la insignia y fuera el campo `verified` que la
    alimentaba.

13. **Once RUT inventados, repartidos en dos archivos.** Seis en
    `js/dashboard.js`, en los tres generadores de documentos legales
    (contrato de arriendo, acta de entrega, descarga): `12.345.678-9` para la
    propietaria y `98.765.432-1` para el inquilino. Cinco en `registro.html`:
    el campo del paso de identidad, los dos resúmenes de perfil y las dos
    partes del modelo de contrato, todos con el mismo `12.345.678-9`, que ahí
    aparecía como RUT de dos personas distintas. Son números con forma válida
    que pueden pertenecer a alguien real, dentro de documentos que parecen
    contratos. Todos dicen ahora «No aplica (demostración)», que es lo que ya
    hacían el panel y `js/contratos.js`.
14. **Ocho afirmaciones de verificación que no ocurre.** `registro.html`
    decía «Tu cuenta está verificada», «Cuenta: Verificada», «Identidad:
    Verificada», «Contrato: Revisado y aceptado», «Identidad verificada» y
    «Solvencia verificada» en la lista de pasos, «el propietario verá tu
    perfil verificado» y «verás perfiles verificados». `publicar.html` lo
    repetía en las dos descripciones que leen los buscadores: «encuentra
    arrendatarios verificados». Y el modelo de contrato escribía
    «[Verificado por Lofti]» en el lugar de la contraparte. No existe el
    mecanismo que haría ninguna de esas comprobaciones: la verificación de
    identidad real es el bloqueo 2. Ahora los pasos dicen qué se entregó
    («Datos de identidad entregados», «Antecedentes entregados») y el cierre
    dice «No se verificó ninguna identidad ni se firmó ningún contrato».

15. **«Firmado» a secas en los documentos.** El botón dice «Firmar
    (simulado)» y los pagos dicen «Pago simulado», pero lo que quedaba
    después de firmar decía «Firmado», dentro de un documento con aspecto de
    contrato y en las tarjetas de estado de firma. No hay firma electrónica:
    es el bloqueo 3. Ahora dice «Firmado (simulado)», como el resto del
    recorrido. Los tres generadores de `js/dashboard.js` siguen pasando la
    firma en `true`, que es coherente con la historia de la demostración: un
    contrato vigente se firmó en el relato. Lo que no podía quedar era la
    palabra sin la marca.
16. **El generador de documentos estaba escrito entero sin tildes.**
    `js/lofti-docs.js` produce el contrato, el acta de entrega, el inventario
    y el comprobante, y de 99 palabras solo una llevaba tilde. En pantalla se
    leía «CLAUSULAS», «duracion», «Garantia», «Firma electronica», «a traves
    de Lofti», «no constituye asesoria legal», «Comision Venti», «debito»,
    «credito». 37 palabras en ese archivo y 10 más en `js/contratos.js`.
    Las rondas anteriores no lo alcanzaron: barrían las cadenas de los
    archivos JS con una expresión que no capturaba las de este, que son
    largas y van dentro de arreglos. Es la salida más formal del producto y
    era la peor escrita.

17. **Veintiún palabras sin tilde más, encontradas mirando lo que se ve.**
    Esta vez el barrido no leyó el código: abrió las 28 pantallas, los cinco
    documentos generados y la pasarela de pago en el navegador y revisó el
    texto que quedaba en pantalla, más los atributos que lee un lector de
    pantalla. Aparecieron «Version» en la cabecera de los cinco documentos,
    «5 dias habiles» en el contrato, «GARANTIA» y «verificacion» en el
    registro de garantía, «ECONOMICO» en el comprobante, «Inventario
    fotografico» en la pestaña, «Revision» y «Aceptacion» en la línea de
    tiempo del contrato, «Proximo paso», «Liquidacion Propietario» en el
    visor y en el documento, y «Puntuacion de 1 a 5 estrellas» en el
    `aria-label` de las valoraciones, que nadie ve pero un lector de pantalla
    dice en voz alta.

    Dos huecos del método, que es lo que importa. El primero: el barrido del
    navegador usó `innerText`, que no incluye `aria-label`, `placeholder`,
    `title` ni `alt`; por eso hizo falta una segunda pasada sobre esos
    atributos. El segundo: al revisar el contrato miré solo el documento y no
    el panel que lo rodea, y ahí estaban «Revision» y «Proximo paso» a la
    vista. Es el mismo error que las tres rondas anteriores: revisar una
    parte y dar por buena la totalidad.

18. **El modo oscuro no se había revisado nunca, y el botón principal del
    sitio era ilegible en él.** `QA_ESCENARIOS.md` lo decía con todas sus
    letras: «El modo oscuro no se revisó página por página en esta fase».
    Esta ronda lo midió, no lo miró: un medidor de contraste recorrió cada
    texto visible de las 28 pantallas, calculó el color de fondo real
    siguiendo la cadena de transparencias y lo comparó con el mínimo de
    WCAG 2.1 AA.

    El fallo de raíz era uno solo, repetido 40 veces. Los acentos de la
    marca se aclaran en modo oscuro —el burdeos pasa a rosa, el verde y el
    rojo se iluminan—, pero el texto encima estaba escrito a mano como
    `color: #fff` y no se aclaraba con ellos. El botón `.btn-brand`, que es
    el botón principal de todo el sitio, quedaba en 2,33:1. Se corrigió con
    un token, `--on-accent`, en vez de con 40 parches: blanco en claro,
    `#121110` en oscuro. En modo claro no cambia un solo píxel.

    Lo demás que apareció: `--match-ink` y `--people-ink` estaban
    calibrados «sobre blanco» y el bloque oscuro no los redefinía, así que
    «Empezar de a dos» y «Publicar la mía» salían oliva sobre oliva y cobre
    sobre cobre, 1,97:1 y 2,04:1. La chapa «Ejemplo» del buscador tenía el
    blanco escrito a mano. «Sin fotografías» iba en `--muted` sobre los
    recuadros de color. `.btn` no fijaba fondo, así que un botón sin
    variante tomaba el gris del navegador —y en él «Eliminar cuenta» caía a
    1,46:1—. Y `<mark>`, dentro de los documentos generados, se quedaba con
    el negro del navegador sobre un oliva oscuro.

    Dos cosas que conviene decir. La primera: el medidor encontró un fallo
    que **también estaba en modo claro** y que tres rondas de revisión a ojo
    no vieron. El aviso de advertencia usaba `--ink` sobre `--warning`:
    3,29:1, bajo el mínimo, desde siempre. La segunda: mirar capturas no
    sirve para esto. Un contraste de 4,2:1 y uno de 4,8:1 se ven iguales en
    pantalla, y uno cumple y el otro no.

    Verificado en los dos modos: 28 pantallas, los seis documentos
    generados, el panel del contrato, la pasarela y el recorrido de
    `demo.html`, sin un solo fallo. Capturas en `img/entrega/oscuro-*.jpg`.

19. **El punto de estado del modal de verificación, 2,55:1, y un verde que
    fallaba en modo claro desde el principio.** La ronda anterior midió las
    pantallas en reposo. Esta midió lo que solo aparece al equivocarse o al
    abrir algo: formularios con error en cinco páginas, el modal de
    verificación de identidad, el de negociación, el visor de documentos, la
    pasarela entera y su camino de rechazo con el reintento.

    Dos defectos. El primero: el punto de estado del modal de verificación
    llevaba `background:var(--warning);color:#fff` **como estilo en línea**,
    dentro de `js/kyc-modal.js`. El barrido anterior recorrió las hojas de
    estilo y no los atributos `style` del JavaScript, así que ese quedó
    fuera: 2,55:1 en oscuro.

    El segundo apareció en modo claro, no en oscuro: `--done`, el verde de
    «hecho», valía `#239B54`. Da 3,57:1 contra el blanco **en los dos
    sentidos** —con texto blanco encima y como texto sobre blanco—, así que
    «✓ Firmado (simulado)» no cumplía y nunca había cumplido. Ahora es
    `#1B7A42`: 5,37:1 en ambos, el mismo verde un poco más hondo.

    Y una corrección del instrumento: el medidor saltaba los textos de menos
    de dos caracteres, de modo que los indicadores de un solo signo —el ✓,
    el ⏳, el × — no se habían medido nunca. Con el umbral en uno apareció el
    punto del modal. Por eso esta ronda rehízo las 28 pantallas además de
    los estados nuevos: bajar el umbral invalidaba la medición anterior.

    Tres cosas más, que no son defectos de contraste pero conviene saber.
    `#proc-ov`, el modal de proceso, existe en seis páginas y
    `js/process-flow.js` lo oculta al cargar: es marcado muerto.
    `puerta.html` no carga `styles.css`, solo `fonts.css` y estilos en
    línea, así que es siempre clara aunque el sistema esté en oscuro.
    Y `registro.html` no tiene errores en línea: su validación vive en la
    caja de acceso de las páginas públicas.

20. **Un modal entero que no se podía abrir, en seis páginas.** Apareció
    midiendo el contraste: intenté abrirlo para medirlo y no se abría.
    `js/process-flow.js` lo ocultaba con `display:none` en cuanto cargaba, y
    la función que supuestamente lo abría, `window.openProceso`, no abría
    nada: redirigía a `/negociacion`.

    Al tirar del hilo, el archivo completo estaba muerto. Nadie llamaba a
    `openProceso` —ni un `onclick`, ni otro script— y el `#demo-proceso` al
    que se enganchaba no existe en ningún HTML. Las seis páginas cargaban un
    script de diez líneas cuyo único efecto era esconder un modal que nadie
    iba a ver.

    Se quitó el conjunto: el marcado de las seis páginas, las seis etiquetas
    `<script>`, el archivo `js/process-flow.js` y las veintiséis reglas
    `.proc-*` de `styles.css`, que no usaba ningún otro marcado. Son 95
    líneas menos y una petición HTTP menos por página.

    Antes de borrar se comprobó cada clase y cada id uno por uno: `proc-ov`,
    `proc-x`, `proc-head`, `proc-role`, `proc-stepbar`, `proc-body`,
    `proc-steps`, `proc-modal`, `proc-contract` y `proc-done` no aparecían
    en ninguna otra parte. `proc-contract` y `proc-done` ya no aparecían ni
    siquiera en el marcado muerto: eran estilos para contenido que un
    JavaScript anterior inyectaba y que ya no existe.

    Un detalle del camino: el modal declaraba
    `aria-labelledby="proc-h"` y no había ningún elemento con ese id.

21. **Dos scripts más que no hacían nada, en las mismas seis páginas.** El
    modal muerto del punto anterior apareció por casualidad, así que se buscó
    el resto con un método en vez de con la vista: un inventario que cruza
    cada `getElementById` contra los id que existen en el marcado, cada
    archivo JavaScript contra las etiquetas `<script>` que lo cargan, cada
    `window.X` contra quien lo nombra, cada imagen contra quien la referencia
    y cada clase del CSS contra el marcado.

    - `js/payment-sim.js` buscaba `#pay-btn`, que no existe en ninguna
      página. Y lo que hacía si lo hubiera encontrado estaba prohibido: un
      `setInterval` de 700 ms que recorría tres nodos y terminaba escribiendo
      «✓ Pago simulado (demo)». `CLAUDE.md` prohíbe confirmar pagos con
      temporizadores, y §17 prohíbe el éxito por reloj. El código estaba
      muerto, pero era exactamente el patrón que el encargo descarta.
    - `js/hero-gradient.js` eran 74 líneas de WebGL con un shader de ruido
      símplex para pintar un `<canvas id="hero-bg">` que no existe en ninguna
      página. El degradado que se ve en el hero es `.hero-shade`, una regla
      CSS, y no cambia: esto nunca llegó a dibujar un píxel.

    Las dos se quitaron con sus seis etiquetas `<script>` cada una. Cada
    página pública pasa de 21 a 19 peticiones de JavaScript. Con el modal del
    punto 20 son tres archivos y dieciocho etiquetas en total.

    Una trampa del camino: `pay-btn` aparecía también en `js/dashboard.js`, lo
    que parecía desmentir que estuviera muerto. Era `dash-pay-btn`, otro
    identificador: una coincidencia de subcadena. Se comprobó antes de borrar.

22. **El modal de verificación de identidad existía y nada lo abría.** Fue el
    hallazgo del inventario que no se resolvía borrando. `window.openKYC`
    estaba definido en `js/kyc-modal.js`, el marcado `#kyc-ov` estaba en siete
    páginas, el modal funcionaba al invocarlo a mano —se le midió el contraste
    en los dos modos— y ningún botón, enlace ni script lo llamaba.

    No era código que sobrara: era una función sin conectar, y su ausencia
    dejaba al sitio diciendo dos cosas distintas. La propia pantalla dice
    «Antes de abrir el chat, Lofti verifica quién eres», y
    `docs/seguridad.html` afirma que «solo se puede contactar tras
    verificación». El botón «Escribir al propietario» de `propiedad.html`
    abría la conversación directamente, sin pasar por nada.

    Se conectó ahí, que es el único punto del sitio donde se contacta a un
    propietario: `js/propiedad-detail.js` ahora abre el modal antes de iniciar
    la conversación. El cuerpo del `contactBtn` se extrajo a
    `startConversation()` y el modal lo recibe como continuación, de modo que
    «Continuar sin verificar (demo)» sigue el camino que la persona pidió en
    lugar de redirigir a la negociación, que era su destino fijo anterior.
    `window.openKYC(prop, onContinue)` mantiene el comportamiento viejo cuando
    no se le pasa continuación.

    Lo que **no** se hizo, a propósito: el modal no verifica nada. Sus tres
    pasos siguen marcados «Pendiente de integración» y el aviso sigue diciendo
    que hace falta un proveedor KYC habilitado. No hay temporizador, no se
    pide ningún dato y no se simula ningún proveedor, como exigen §17 y
    `CLAUDE.md`. El punto 2 de los bloqueos de pre-producción sigue abierto:
    esto conecta la pantalla, no la verificación.

23. **La demostración decía que había guardado la fotografía y la perdía al
    recargar.** Defecto propio, introducido al construir el registro del
    estado del inmueble, y encontrado auditando esos mismos commits.

    La pantalla guardaba la fotografía completa como data URL dentro del
    dataset de `localStorage`. Una foto de teléfono pesa entre 2 y 5 MB y en
    base64 crece un tercio más, así que un informe de un departamento entero
    pasaba del límite del navegador. Y `js/demo-state.js` atrapaba el error de
    escritura sin decir nada:

    ```js
    try { localStorage.setItem(keyFor(datasetId), JSON.stringify(ds)); }
    catch (e) { /* noop */ }
    ```

    Ese `noop` es razonable para el estado pequeño que el almacén manejaba
    antes. Con fotografías dentro, deja de serlo: el servicio devolvía
    `{ok: true}`, la pantalla decía «Fotografía registrada», la imagen
    aparecía en la grilla, y al recargar no estaba. Medido en el navegador:
    de 40 intentos, el servicio dio 36 por buenos y solo 13 quedaron
    guardados. Ningún error llegó a la persona.

    Se corrigió por los dos lados. La causa de raíz: la fotografía se reduce
    a 1600 px de lado mayor y JPEG de calidad 0,75 antes de guardarla, lo que
    en la prueba bajó una foto de 2.806 KB a 754 KB —y eso con ruido
    aleatorio, que es el peor caso para JPEG; una foto real baja más. El
    resguardo se calcula sobre los bytes que se guardan, que son los
    reducidos, y la pantalla lo dice. El síntoma: `save()` ahora recuerda si
    la escritura entró, y si no entró descarta también la copia en memoria
    para que las dos digan lo mismo. `addConditionPhotos` lo consulta y
    devuelve un error en lugar de un éxito que la recarga desmiente.

    El camino real no estaba afectado: manda el archivo original al servidor y
    no guarda nada en el navegador.

24. **Dos primeras fotografías a la vez rompían el índice único.** También
    defecto propio y también de estos commits. La ruta leía si la etapa
    existía y, si no, la creaba:

    ```js
    if (!estado) {
      await prisma.conditionPhase.create({ data: { contractId: contract.id, phase } });
    }
    ```

    Si el inquilino y el propietario subían la primera fotografía al mismo
    tiempo, los dos leían que la etapa no existía y el segundo `create`
    chocaba con `@@unique([contractId, phase])`.

    No es teórico: se probó contra el servidor que aún corría el código
    anterior y devolvió `500 Error interno`, con `P2002 Unique constraint
    failed on the fields: (contractId, phase)` en el registro. Con `upsert` en
    lugar de `create`, las dos subidas simultáneas devuelven 201 y queda una
    sola fila de etapa.

    Comprobado en el navegador: el modal se abre con el título de la vivienda
    en el texto, los tres pasos y los dos botones; «Continuar sin verificar
    (demo)» crea la conversación y lleva a `mensajes`; «Cerrar» y la ✕ no
    crean ninguna. El recorrido de prueba se deshizo con `resetScenario()`.

### Lo que el inventario encontró y no se tocó

Borrar no siempre es la respuesta. El inventario dejó otras seis cosas sin
uso, y ninguna se quitó, porque quitarlas sería esconder el problema en vez de
resolverlo. Quedan anotadas:

1. **`js/auth-registration.js` nunca pasa de su séptima línea.** Busca
   `#auth-buttons`, que no existe en ninguna página, y vuelve. Seis páginas lo
   cargan. Contiene la lógica del recuadro de acceso, así que se deja: es
   trabajo pendiente de enganchar, no residuo.
2. **`js/path-cards.js` abre paneles que no existen.** Busca `#sub-vivir` y
   `#sub-arrendar`; no están en ningún HTML. Las tarjetas sí existen, así que
   el script sigue cambiando `aria-expanded` y esa parte se ve. Quitarlo
   cambiaría comportamiento visible.
3. **Dos exportaciones que nadie nombra**: `window.loftiApi` en `js/api.js` y
   `window._loftiSetRole` en `js/role-selector.js`. Una línea cada una.
4. **Veinte imágenes sin referencia, unos 2,6 MB**, entre ellas
   `img/hero-santiago.webp` (479 KiB) y dos PNG de `img/lofti-editorial/`
   (1,2 MB entre los dos). No se borran sin que alguien confirme cuáles son
   descartes y cuáles reserva: son material gráfico, no código.
5. **294 de las 1.096 clases del CSS no aparecen en ningún marcado.** La cifra
   es una pista, no una condena: hay clases que el JavaScript arma por
   concatenación y que un análisis estático no ve. Hace falta revisarlas a
   mano antes de tocar nada.
6. **Cinco páginas a las que nadie enlaza**: `404.html` (la sirve el servidor,
   es correcto), `invitar.html`, `reviews.html`, `subir-fotos.html` y
   `lab-tipografia.html`. Las tres del medio son pantallas reales sin camino
   de entrada; la última parece una prueba de tipografías.

El inventario quedó como `scratchpad/muerto.py` durante la sesión y no se
incorporó al repositorio: es una herramienta de una pasada, no parte del sitio.

Además: `CLAUDE.md` decía que las tipografías venían de Google Fonts y que la
familia de interfaz era Geist. Desde R2 están alojadas en `fonts/` y la
familia es Source Sans 3. También tenía `--muted` con un valor que ya no es el
de `styles.css`. Corregido.

### Los dos más graves de toda la revisión:

1. **Una sola firma activaba el contrato de arriendo** (R9). El propietario
   podía poner en marcha un arriendo sin que el inquilino firmara. Dos pruebas
   existentes daban por buena esa conducta: afirmaban el defecto.
2. **El cierre de sesión llamaba al backend real desde la demostración** (R9).
   `gate.js` corre antes que `api.js` y su `fetch` esquivaba el bloqueo.
   Contradice el §9.2: un código de acceso no debe tocar el servidor.

---

## 12. Archivos modificados

64 archivos: 28 HTML (las 27 páginas del sitio más `lab-tipografia.html`), 19 JS, 5 CSS, 5 Markdown, 3 fuentes WOFF2, 3 JSON y una
licencia en texto plano.

**Archivos nuevos (18)**

```
QA_ESCENARIOS.md          css/fonts.css             fonts/LICENSES.md
fonts/newsreader-latin.woff2                        fonts/source-sans-3-latin.woff2
fonts/source-sans-3-latin-ext.woff2                 js/demo-fixtures.js
js/demo-service.js        js/demo-service.test.js   js/demo-session.js
js/gate.js                lab-tipografia.html       map/LICENCIAS.md
map/README.md             map/lofti-light.json      vendor/MAPLIBRE-LICENSE.txt
vendor/maplibre-gl.css    vendor/maplibre-gl.js
```

**Archivos eliminados (1)**

```
css/leaflet.css
```

**No se tocaron**, como pide el §3: `index_single_page_backup.html` y
`public/index.html`.

La lista completa con el tipo de cambio por archivo:

```
git diff --name-status main...rediseno-integral
```

---

## 14. Limitaciones pendientes

### Bloquean la operación comercial

Ninguno se resuelve con código de interfaz:

1. Integración real con Venti. El adaptador sigue en `NOT_CONFIGURED`.
2. Verificación de identidad real.
3. Firma electrónica con proveedor habilitado.
4. Revisión jurídica de `terminos.html` y `privacidad.html`.
5. Reemplazo de `MemoryStore` por Redis o PostgreSQL en el servidor.
6. Protección CSRF en los formularios con estado.
7. Recuperación de contraseña.
8. CSP como cabecera HTTP además del `<meta>`, y SRI donde corresponda.

### Quedaron abiertas en el rediseño

- `subir-fotos.html` no está conectado al servicio: publicar un aviso no sube
  fotografías.
- 574 valores de espaciado siguen fuera de la escala de 4/8/12/16/24/32/48/64.
  No se barrieron a máquina porque los valores comunes (10, 14, 20, 6 px)
  quedan a igual distancia de dos pasos de la escala y moverlos a ciegas
  cambiaría cientos de cajas sin poder verificarlas.
- El modo oscuro no se revisó página por página.
- No hay pruebas automatizadas de interfaz. Las 63 pruebas cubren la capa de
  datos.
- Solo hay un inquilino jugable por dataset. Las otras personas de las
  conversaciones no se pueden encarnar.
- `registro.html` tiene trece observaciones de diseño sin resolver.
- Se revisaron los cinco archivos que llaman a `/api/`. Tres estaban
  protegidos (`gate.js`, `site-nav.js`, `mensajes.js`, `propiedad-detail.js`)
  y dos no (`contratos.js`, `notificaciones.js`); los dos quedaron corregidos.
  `js/auth-registration.js` llama al backend de autenticación a propósito: es
  el registro real y debe seguir siendo del servidor. Conviene comprobar qué
  muestra ese formulario si alguien lo abre dentro de una sesión de
  demostración.
- `js/property-explorer.js` calcula `ownerVerified` a partir del catálogo,
  pero nada lo consume. No se ve en pantalla; queda como campo muerto.
- `docs/plataforma.html` y `docs/seguridad.html` describen en presente la
  verificación de identidad, los ingresos acreditados y el tratamiento de
  contraseñas y sesiones. No son páginas del sitio, son documentos de diseño,
  y no se tocaron. Conviene revisarlos antes de publicarlos o citarlos: hoy
  leen como descripción de algo que funciona.
- El barrido de tildes sobre el texto renderizado quedó hecho: 28 pantallas,
  cinco documentos generados, el panel del contrato completo y la pasarela de
  pago, con atributos incluidos, todos limpios. Queda fuera lo que solo
  aparece en estados que el recorrido no alcanzó: formularios con error,
  modales de confirmación, el modo oscuro y los textos que dependen de datos
  que la demostración no produce.
- `demo.html` llama a `startDemo('arrendatario')` en el botón «Soy
  inquilino». La palabra `arrendatario` se había eliminado del vocabulario de
  roles. Aquí no rompe nada, porque es el estado del recorrido y no la sesión,
  pero quedó un término que el resto del proyecto ya no usa.
- Las capturas son de una pasada por cada página, no de cada estado de cada
  página: no están los modales, los formularios con error ni el modo oscuro.

---

## Estado

Lofti **no está lista para producción**. Mientras sigan abiertos los ocho
bloqueos de arriba, ninguna de las tres experiencias de demostración —por bien
que se comporten— habilita operación comercial.

La rama no se fusionó a `main` y no se desplegó. Un push a `main` dispara el
despliegue automático a `www.loftichile.cl`, así que esa decisión queda donde
corresponde: en quien autoriza.
