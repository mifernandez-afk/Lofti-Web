# Ilustraciones pendientes

El encargo V7 describe un elenco de once grupos de personajes y unas sesenta
escenas. El proyecto tiene hoy **seis ilustraciones utilizables** y **un
personaje del elenco nuevo**. Este archivo dice qué hay, qué falta y dónde está
reservado el espacio, para que nadie rellene un hueco con un personaje genérico
que altere la identidad aprobada.

## Lo que existe

| Archivo | Qué muestra | Dónde se usa |
|---|---|---|
| `img/lofti-editorial/mujer_con_maleta_y_celular.webp` | Mujer con maleta revisando el teléfono | Portada, «Busco dónde vivir» |
| `img/lofti-editorial/entrega_de_llaves.webp` | Entrega de llaves entre dos personas | Portada, estación 6 |
| `img/lofti-editorial/colaboracion_tablet.png` | Dos jóvenes con una tablet | Sin usar |
| `img/lofti-editorial/contrato_digital_en_casa.png` | Pareja con el contrato digital | Sin usar |
| `img/lofti-editorial/mudanza_en_armonia.png` | Mudanza | Sin usar |
| `img/como-funciona/01-busqueda-cafe.webp` | Tres amigos buscando desde una cafetería | Portada, «Quiero compartir» |
| `img/como-funciona/02-acuerdos-parque.webp` | Conversación en un parque | Portada, estación 4 |
| `img/como-funciona/03-contrato-digital.webp` | Contrato digital | Portada, estación 5 |
| `img/como-funciona/04-nuevo-hogar.webp` | Nuevo hogar | Portada, estación 8 |
| `img/personajes-oficiales/damian/damian-casual.webp` | Damián, de pie | Compatibilidad |

`01-busqueda-cafe.webp` sí corresponde a los universitarios del elenco: jockey
azul con audífonos, chaqueta verde con lentes oscuros, aros dorados. Las de
`lofti-editorial/` son de una tanda anterior: respetan la dirección de arte
—rostros sin ojos ni boca, color plano, paleta Lofti— pero **no son los
personajes nombrados en V7**.

## Huecos reservados en la portada

| Lugar | Ilustración que pide el encargo | Estado |
|---|---|---|
| Hero | Composición urbana de Santiago **con los personajes oficiales** | Va el skyline solo. El espacio existe. |
| «Tengo una propiedad» | Nono y Nona publicando una propiedad | Reservado. Sin ilustración, no se sustituye. |
| Estación 6 | Entrega de llaves **entre Nono y el Ñuñoino** | Va la genérica aprobada. Falta la del elenco. |

El bloque «Tengo una propiedad» se compone sin ilustración en vez de mostrar un
recuadro vacío: un hueco visible parece una página rota. El espacio vuelve al
añadir el archivo y quitar la clase `camino--sin-ilu`.

## Lo que falta, por personaje

- **Ñuñoino 1** — 6 escenas. Ninguna.
- **Nono** — 5 escenas. Ninguna.
- **Nona** — 4 escenas. Ninguna.
- **Abogado y Abogada** — 5 escenas. Ninguna.
- **Universitarios** — 8 escenas. Solo la de la cafetería.
- **Universitarias** — 6 escenas. Ninguna.
- **Familia** — 6 escenas. Ninguna.
- **Pololo y Polola** — 6 escenas. Ninguna.
- **Ñuñoina 1** — escenas de independencia. Ninguna.
- **Damián** — de pie, aprobada. Lista.
- **Mascotas** — perro, gato y pez. Ninguna.

## Cómo generarlas

El prompt complementario del encargo V7 está escrito para un modelo de
imágenes, con la lámina del elenco como referencia maestra. **Esa lámina no
está en el repositorio**: hay que añadirla antes de generar nada, o las escenas
nuevas no podrán respetar el vestuario, los tonos de piel ni los accesorios.

Entrega esperada: PNG con fondo transparente de verdad, 2048 px en el lado
mayor, un archivo por escena. Al incorporarlas, convertirlas a webp: los PNG de
esta tanda pesaban 508 KB y 764 KB, y en webp con alfa quedaron en 65 KB y
128 KB sin perder los bordes.
