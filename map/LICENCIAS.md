# Mapa — licencias y atribución

## Qué se usa

| Pieza | Origen | Licencia |
|---|---|---|
| `vendor/maplibre-gl.js` y `.css` | MapLibre GL JS 5.6.0 | BSD 3-Clause (`vendor/MAPLIBRE-LICENSE.txt`) |
| Teselas vectoriales | OpenFreeMap, `tiles.openfreemap.org` | Proyecto MIT · esquema OpenMapTiles |
| Datos del mapa | OpenStreetMap | Base de datos de OpenStreetMap |
| `map/lofti-light.json` | Fork del estilo Positron de OpenFreeMap | Código BSD 3-Clause · diseño CC BY 4.0 |
| Tipografía de las etiquetas | Noto Sans, servida por OpenFreeMap | SIL Open Font License 1.1 |
| Iconos del sprite | Maki | CC0 1.0 |

Positron deriva a su vez de CartoDB Basemaps, diseñado por Stamen y Paul Norman
para CartoDB Inc., bajo CC BY 3.0.

## Atribución obligatoria

Se muestra en el control de atribución de MapLibre, en cada mapa:

    © OpenMapTiles · Datos de OpenStreetMap

La mención a OpenFreeMap es opcional según su documentación; se incluye igual.

## Uso comercial

OpenFreeMap responde «Yes» a «Is commercial usage allowed?» y declara su
instancia pública gratuita, sin registro, sin claves ni cookies, y sin límite
de vistas ni de peticiones. Verificado el 8 de diciembre de 2026 en
<https://openfreemap.org/> y en el README de <https://github.com/hyperknot/openfreemap>.

## Lo que no está garantizado

Su autor declara: «At the moment, I don't offer SLA guarantees or personalized
support». No hay acuerdo de nivel de servicio. Por eso el buscador funciona sin
el mapa: la lista es la vista principal y el mapa es un complemento que, si
falla, lo dice y no bloquea la búsqueda.

Antes de operar comercialmente conviene decidir si se acepta esa ausencia de
garantía o si se paga un proveedor con acuerdo de servicio. Eso es una decisión
de negocio, no técnica, y no está tomada.

## Qué se cambió respecto del original

`map/lofti-light.json` solo cambia colores, el nombre del estilo y retira la
capa de relieve de Natural Earth. La geometría, los filtros y los niveles de
zoom son los de Positron. Se regenera con el script del repositorio si hace
falta actualizar desde el original.

## Hosts que el navegador debe alcanzar

Solo `tiles.openfreemap.org`: teselas, sprites y tipografías de las etiquetas.
Es el único origen externo que la CSP autoriza para el mapa.
