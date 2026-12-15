# Tipografías alojadas localmente

Las cuatro familias se distribuyen bajo la SIL Open Font License 1.1, que
permite el uso comercial y la redistribución junto al producto.

| Archivo | Familia | Versión | Licencia | Origen |
|---|---|---|---|---|
| `geist-latin.woff2` | Geist (variable 400–700, latin) | v5 | SIL OFL 1.1 | https://fonts.google.com/specimen/Geist |
| `geist-latin-ext.woff2` | Geist (variable 400–700, latin-ext) | v5 | SIL OFL 1.1 | https://fonts.google.com/specimen/Geist |
| `geist-mono-latin.woff2` | Geist Mono (variable 400–600, latin) | v6 | SIL OFL 1.1 | https://fonts.google.com/specimen/Geist+Mono |
| `geist-mono-latin-ext.woff2` | Geist Mono (variable 400–600, latin-ext) | v6 | SIL OFL 1.1 | https://fonts.google.com/specimen/Geist+Mono |
| `source-sans-3-latin.woff2` | Source Sans 3 (variable 400–700, latin) | v20 | SIL OFL 1.1 | https://github.com/adobe-fonts/source-sans |
| `source-sans-3-latin-ext.woff2` | Source Sans 3 (variable 400–700, latin-ext) | v20 | SIL OFL 1.1 | https://github.com/adobe-fonts/source-sans |
| `newsreader-latin.woff2` | Newsreader (variable opsz 6–72, 400–600, latin) | v26 | SIL OFL 1.1 | https://github.com/productiontype/Newsreader |

Subconjuntos descargados desde el servicio de Google Fonts, que los sirve con la
misma licencia OFL. Solo se alojan los rangos `latin` y `latin-ext`: son los que
cubren el español de Chile. No se incluyen cirílico, griego ni vietnamita.

Texto completo de la licencia: https://openfontlicense.org/

Al servirlas desde el propio dominio, el navegador deja de pedir recursos a
`fonts.googleapis.com` y `fonts.gstatic.com`. Eso permite cerrar esas dos
excepciones en la CSP y evita enviar la IP de las visitas a un tercero.

## Qué pinta cada una

| Familia | Uso | Token |
|---|---|---|
| Geist | Interfaz, titulares de aplicación, montos | `--sans` |
| Newsreader | Frases editoriales e intervenciones de marca | `--display` |
| Geist Mono | Referencias y códigos. Nunca dinero | `--code` |
| Source Sans 3 | Respaldo si Geist no llega | — |

Source Sans 3 queda declarada pero no se descarga: una familia se pide cuando de
verdad pinta algo, y Geist va delante en `--sans`. Medido con Resource Timing en
garantía, panel y vivienda: cada página pide `geist-latin.woff2` y
`newsreader-latin.woff2`, nada más.

Los montos siguen con `--sans` y `tabular-nums`, no con la monoespaciada: las
cifras de dinero deben sentirse cotidianas, no de terminal.
