# Lofti — Escenarios funcionales y validación visual

Fecha de ejecución: 8 de diciembre de 2026
Rama: `rediseno-integral`
Método: recorrido en navegador real (servidor local `npx serve . -p 8080`), más
`npm test` (63 pruebas).

Este documento registra lo que se probó y lo que se encontró. No es una
certificación de que Lofti esté lista para operar: los bloqueos de
pre-producción siguen abiertos y están listados al final.

---

## Escenario A — Inquilino con actividad

Código `INQUILINO`. Dataset `ds-activity`, usuario `u-tenant-1` (Martín Soto).

| Paso | Resultado |
|---|---|
| Entrada por la puerta | Sesión `{mode: demo, role: inquilino, scenario: activity}` |
| Catálogo | 9 propiedades publicadas, con aviso de datos ficticios |
| Guardar una vivienda | Persiste; aparece en Guardados con el total con Lofti |
| Panel | Próximo pago $460.000, contrato vigente, 7 documentos |
| Historial de pagos | $4.600.000 pagados en 10 meses, $460.000 pendiente |
| Pasarela: resumen | $450.000 + $10.000 = $460.000 |
| Pasarela: medio de pago | Débito $6.962 → recibe $433.038 · Crédito $8.568 → $431.432 |
| Pasarela: rechazo | El período sigue pendiente, se ofrece reintentar |
| Pasarela: reintento y aprobación | Queda pagado; se abre el período siguiente |
| Comprobante | `DEMO-202701-0002`, marcado sin validez contractual ni tributaria |

Los montos coinciden exactamente con §26 del encargo. La comisión de la
pasarela se calcula sobre la renta, no sobre el total pagado.

La pasarela no pide número de tarjeta, CVV, clave ni RUT, y lo dice en
pantalla. El resultado lo elige la persona: ningún temporizador aprueba nada.

## Escenario B — Propietario con actividad

Código `ARRENDADOR`. Mismo dataset, usuario `u-owner-1` (Carolina Muñoz).

| Paso | Resultado |
|---|---|
| Propiedades | A arrendada ($450.000), B publicada ($390.000), un borrador |
| Pagos | El pago que hizo el inquilino aparece como $433.038 recibidos |
| Período siguiente | $433.038 marcado «estimado» mientras no se elige medio |
| Publicación por pasos | Bloquea al paso 3 sin arriendo ni fecha; no hay éxito falso |
| Desglose al publicar | $320.000 → inquilino $330.000, pasarela $4.950, recibe $305.050 |
| Publicar | El borrador pasa a publicada y queda en el panel |
| Interesados | Dos postulaciones, sin puntajes crediticios ni verificaciones |
| Negociación | Cambiar una condición deja sin efecto las dos aceptaciones |
| Contrato | Se genera en borrador, marcado como documento de demostración |
| Firma | Requiere la firma de cada parte (corregido en esta fase) |

## Escenario C — Cuenta nueva

Código `NUEVA`, se elige perfil en la puerta. Dataset `ds-blank`. `DEMO`, que
antes entraba aquí, es ahora la clave única y cae en `ds-activity`.

Todo en cero: 0 postulaciones, 0 visitas, 0 guardados, 0 pagos, 0 contratos,
0 notificaciones. El catálogo sigue disponible, que es lo correcto: una cuenta
nueva puede mirar viviendas. Los estados vacíos explican qué hacer y ofrecen
el camino, en lugar de mostrar una tabla vacía.

## Escenario D — Seguridad y aislamiento

| Prueba | Resultado |
|---|---|
| Llamadas a `/api/` durante la demostración | 0 en las páginas recorridas (ver corrección abajo) |
| `fetch('/api/auth/login')` forzado a mano | `LoftiDemoBlocked` |
| Editar una propiedad de otro dataset | «Propiedad no encontrada» |
| Pagar, firmar o escribir en objetos ajenos | Rechazado por pertenencia |
| Escribir en `ds-blank` | No cambia nada en `ds-activity` |
| Sesión falsificada con rol `admin` | Rechazada; vuelve a una sesión legítima |
| Sesión falsificada con `mode: real` | Rechazada |
| Sesión falsificada con dataset inventado | Rechazada |

**Corrección posterior.** Esa fila decía «0 en todo el recorrido». Era cierta
para las páginas que el recorrido tocó, pero el recorrido no tocó
`contratos.html` ni `notificaciones.html`, y las dos sí llamaban al backend
real. Las llamadas quedaban bloqueadas por `js/api.js`, así que ningún dato
salió del navegador, pero el intento existía y dejaba las dos páginas vacías.
Se corrigió al armar la entrega; está registrado en `ENTREGA.md` como R10. La
afirmación correcta es: de los cinco archivos que llaman a `/api/`, tres
estaban protegidos y dos no.

La validación de la sesión **no es autenticación**. Es no creerle a un valor
que cualquiera puede escribir en `localStorage`. El control de acceso real es
y sigue siendo del servidor (`server/middleware/auth.js`).

## Validación visual

Resoluciones recorridas: 1920×1080, 1440×900, 1280×800, 768×1024, 390×844 y
360×800. Se midió desborde horizontal, tamaño de los blancos táctiles y texto
recortado en cada página, y se miró en pantalla donde la medición marcó algo.

Resultado tras las correcciones: ninguna página desborda horizontalmente en
ninguna de las seis resoluciones. El carrusel de pestañas del panel y la tabla
de pagos se desplazan dentro de su caja, que es su comportamiento esperado.

---

## Defectos encontrados y corregidos en esta fase

1. **Cierre de sesión llamaba al backend real desde la demostración.**
   `gate.js` corre antes que `api.js`, así que su `fetch('/api/auth/logout')`
   esquivaba el bloqueo. Contradice §9.2.
2. **Una sola firma activaba el contrato.** El propietario podía poner en
   marcha un arriendo sin que el inquilino firmara. Ahora firma cada parte y
   el contrato se activa cuando están las dos.
3. **Fotos rotas en Guardados.** El catálogo guarda `{src, alt}` y la tarjeta
   las trataba como texto: `src="[object Object]"`.
4. **`Tipo: habitacion`** en la revisión previa a publicar: la clave interna
   llegaba a la pantalla.
5. **«Superficie: 0 m²»** en la ficha de una propiedad sin superficie
   declarada. Una medida que nadie declaró no son cero metros.
6. **«Propuesta 0»** en las condiciones antes de la primera propuesta.
7. **El panel desbordaba 45 px** a 390 px de ancho: cuatro accesos directos en
   columnas que no se encogen.
8. **Blancos táctiles de 38 px y 36 px** en móvil. El bloque de CSS que decía
   «touch-target minimum» no fijaba ninguno.
9. **Etiquetas sin tilde** en texto visible: «Filtrar por ano», «Metodo»,
   «Terminos y condiciones», «Politica de privacidad», «Proximamente».
10. **Una sesión inventada en `localStorage`** era aceptada tal cual, con el
    rol y el modo que dijera.

## Lo que sigue bloqueado para producción

Ninguno de estos puntos se resuelve con código de interfaz:

1. Integración real con Venti. El adaptador sigue en `NOT_CONFIGURED`.
2. Verificación de identidad real.
3. Firma electrónica con proveedor habilitado.
4. Revisión jurídica de `terminos.html` y `privacidad.html`.
5. Reemplazo de `MemoryStore` por Redis o PostgreSQL en el servidor.
6. Protección CSRF en los formularios con estado.
7. Recuperación de contraseña.
8. CSP como cabecera HTTP además del `<meta>`, y SRI donde corresponda.

Mientras estos puntos sigan abiertos, Lofti **no está lista para operar
comercialmente**, por bien que se comporten las tres experiencias de
demostración.

## Límites de esta validación

- Las pruebas automatizadas cubren la capa de datos (`js/demo-service.js`),
  no la interfaz. No hay pruebas de interfaz automatizadas.
- Los recorridos se hicieron a mano en un navegador. No quedan como una
  regresión que se vuelva a correr sola.
- `subir-fotos.html` no está conectado al servicio: publicar un aviso no sube
  fotografías.
- El contraste se midió en los dos modos, claro y oscuro, sobre el texto
  renderizado: las 28 pantallas, los seis documentos generados, la pasarela
  completa con su camino de rechazo y el reintento, los formularios con
  error de cinco páginas, el modal de verificación de identidad, el de
  negociación y el recorrido de `demo.html`. Ninguno queda bajo el mínimo de
  WCAG 2.1 AA.

  Lo que la medición no cubre: el texto sobre fotografías, donde se usa el
  fondo de la tarjeta y no los píxeles de la foto; los estados que dependen
  de datos que la demostración no produce; y `puerta.html`, que no carga
  `styles.css` y por eso es siempre clara.

  Una advertencia sobre el método, aprendida midiendo `estado-inmueble.html`:
  **hay que recargar la página en el modo que se va a medir, no cambiar el
  modo con la página abierta.** Varias reglas llevan `transition: color`, y
  una medición tomada mientras el color viaja de un modo al otro no es una
  medición. Al cambiar en caliente, `.prop-back` dio 2,50 y después 3,13;
  recargando da 6,03 en oscuro y 7,53 en claro. Los dos primeros números eran
  del medidor, no de la hoja de estilos. El mismo error puede esconder un
  defecto real, no solo inventarlo, así que conviene tenerlo presente al
  releer cualquier medición de esta entrega.
- Las rutas del estado del inmueble (`/api/contracts/:id/condition-photos`) se
  probaron de extremo a extremo contra el servidor real, con sesión, CSRF y
  subida multipart: una fotografía recién tomada no levanta señales; una con
  etiqueta `Software` y fecha de hace cinco semanas levanta
  `software-de-edicion` y `fecha-de-captura-lejana`; un PNG sin EXIF levanta
  `sin-exif`; la salida se rechaza con el contrato solo firmado; un espacio
  vacío se rechaza; cada parte confirma una vez y la segunda confirmación
  cierra la etapa, que deja de aceptar fotografías; y un tercero recibe 403 al
  ver, subir y confirmar. Los datos sembrados para la prueba se borraron.

  Lo que **no** se probó: el camino real de `js/estado-inmueble.js`. La
  página se sirve desde un servidor estático que no habla con el backend, y en
  demostración `js/api.js` bloquea `/api/`, así que la rama que llama al
  servidor está verificada por lectura y por las pruebas del servidor, no
  ejecutada desde el navegador. Tampoco se probó la captura en un teléfono
  real: el panel del navegador no tiene cámara.

  Lo que la auditoría posterior de esos commits encontró: la demostración
  perdía fotografías sin avisar y dos primeras subidas simultáneas rompen el
  índice único de la etapa. Los dos están corregidos y verificados; el detalle
  queda en `ENTREGA.md`, puntos 23 y 24. Lo que **no** se corrigió: el tope de
  diez fotografías por espacio solo lo aplica el navegador. El servidor limita
  el peso de cada archivo (5 MB) y cuántas vienen en una misma petición (10),
  pero no cuántas acumula un espacio, así que quien llame la ruta directo pasa
  de diez. Las dos partes del contrato están autorizadas a subir, de modo que
  el daño es ocupar disco, no ver lo que no corresponde.
- Solo hay un inquilino jugable por dataset. Las otras personas que aparecen
  en las conversaciones no se pueden encarnar, así que sus lados del flujo se
  verificaron desde la capa de datos y no desde la pantalla.
