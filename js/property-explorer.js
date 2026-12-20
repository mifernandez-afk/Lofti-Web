/**
 * Lofti — Property Explorer
 * Server-side filtering + pagination. Demo fallback with local filtering.
 * List/Map view with sidebar, moveend viewport filtering, pin-card sync.
 */
(function () {
  'use strict';

  var TINT = {
    'Las Condes': 'var(--home)', 'Providencia': 'var(--people-soft)',
    'Ñuñoa': 'var(--match-soft)', 'Santiago': 'var(--brand-soft)',
    'Macul': 'var(--home-soft)', 'La Florida': 'var(--match-soft)'
  };
  var API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '';
  var DATA = [];
  var TIPO_LABEL = window.LOFTI_PROPERTY_TYPES || { departamento: 'Departamento', casa: 'Casa', habitacion: 'Pieza o habitación', estudio: 'Estudio' };
  var COMUNAS = window.LOFTI_EXPLORER_COMUNAS || ['Providencia', 'Ñuñoa', 'Santiago', 'Las Condes', 'La Florida', 'Macul'];
  var STORAGE_KEY = 'lofti.propertyView';

  /* El catálogo de demostración vive en js/demo-fixtures.js. */

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var fmtK = function (n) { return '$' + Math.round(n / 1000) + 'K'; };
  var esc = window._esc || function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  var state = {
    comuna: null,
    maxPrice: 0,
    rooms: 0,
    tipo: '',
    banos: 0,
    sort: 'reciente',
    view: 'list',
    active: null,
    page: 1,
    total: 0,
    pages: 0,
    isDemo: false,
    loading: false,
    error: null
  };

  var map = null, markers = {}, mapReady = false;
  /* MapLibre toma el centro como [lng, lat], al revés que Leaflet. */
  var mapCenter = [-70.6293, -33.4489];
  var mapLoading = false, mapStarted = false;
  var isPanningTo = false;
  var moveendTimer = null;
  var fetchTimer = null;


  function savedView() {
    try { return localStorage.getItem(STORAGE_KEY) || 'list'; } catch (e) { return 'list'; }
  }
  function saveView(v) {
    try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* noop */ }
  }

  function mapProp(p) {
    return {
      id: p.id, titulo: p.title, comuna: p.comuna, tipo: p.type, precio: p.price,
      piezas: p.rooms, m2: p.area || 0,
      bano: p.bathrooms === 1 ? '1 baño' : p.bathrooms + ' baños',
      banos: p.bathrooms, lat: p.lat, lng: p.lng, desc: p.description,
      photos: p.photos || [],
      /* ownerVerified fuera: el servidor ya no lo publica, y llevarlo al
         modelo dejaba el distintivo a un renderizado de engañar a una visita. */
      ownerName: p.owner ? p.owner.name : ''
    };
  }

  function buildQueryString() {
    var params = [];
    if (state.comuna) params.push('comuna=' + encodeURIComponent(state.comuna));
    if (state.tipo) params.push('tipo=' + encodeURIComponent(state.tipo));
    if (state.maxPrice > 0) params.push('precioMax=' + state.maxPrice);
    if (state.rooms > 0) params.push('piezas=' + state.rooms);
    if (state.banos > 0) params.push('banos=' + state.banos);
    if (state.sort && state.sort !== 'reciente') params.push('sort=' + encodeURIComponent(state.sort));
    params.push('page=' + state.page);
    return params.length ? '?' + params.join('&') : '';
  }

  function fetchProperties() {
    escribirURL();
    clearTimeout(fetchTimer);
    state.loading = true;
    state.error = null;
    renderLoading();

    /* Modo demostración: catálogo del servicio demo, sin tocar el backend. */
    if (window.LOFTI_SESSION && window.LOFTI_SESSION.isDemo()) {
      state.isDemo = true;
      state.loading = false;
      DATA = ordenar(filteredDemo(), state.sort);
      state.total = DATA.length;
      state.pages = 1;
      state.page = 1;
      /* Sin banda amarilla: ocupaba media pantalla en el celular y decía
         lo que ahora dice la línea del conteo, junto a los resultados. */
      render();
      return;
    }

    var url = API_BASE + '/api/properties' + buildQueryString();

    fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      state.isDemo = false;
      state.loading = false;
      state.total = d.total || 0;
      state.pages = d.pages || 1;
      state.page = d.page || 1;
      DATA = d.items.map(mapProp);
      render();
    }).catch(function (err) {
      /* Un error del servidor no se disfraza con datos ficticios. §11.3 */
      console.warn('No se pudo cargar el catálogo:', err);
      state.isDemo = false;
      state.loading = false;
      state.error = 'No se pudo cargar el catálogo de viviendas.';
      DATA = [];
      state.total = 0;
      state.pages = 1;
      render();
    });
  }

  /* Catálogo demo filtrado en memoria, desde el dataset compartido. */
  function filteredDemo() {
    var svc = window.LOFTI_DEMO_SERVICE;
    var source = svc ? svc.catalog() : [];
    return source.filter(function (d) {
      if (state.comuna && d.comuna !== state.comuna) return false;
      if (state.maxPrice && totalMes(d) > state.maxPrice) return false;
      if (state.tipo && d.tipo !== state.tipo) return false;
      if (state.banos === 1 && d.banos !== 1) return false;
      if (state.banos >= 2 && d.banos < 2) return false;
      if (state.rooms >= 3 && d.piezas < 3) return false;
      if (state.rooms && state.rooms < 3 && d.piezas !== state.rooms) return false;
      return true;
    }).map(function (d) {
      return {
        id: d.id, titulo: d.titulo, comuna: d.comuna, tipo: d.tipo, precio: d.precio,
        piezas: d.piezas, m2: d.m2, banos: d.banos,
        /* gastosComunes se perdia en esta transformacion y el buscador
           anunciaba un total sin ellos. null es «no declarado» y 0 es «no
           tiene»: no son lo mismo y no se confunden. */
        gastosComunes: d.gastosComunes === undefined ? null : d.gastosComunes,
        publicadaEn: d.publicadaEn || null,
        bano: d.banos === 1 ? '1 baño' : d.banos + ' baños',
        lat: d.lat, lng: d.lng, desc: d.descripcion,
        photos: (d.photos || []).map(function (ph) { return ph.src || ph; }),
        demo: true
      };
    });
  }

  /* El orden elegido no se aplicaba: los cuatro modos devolvian la misma
     lista. Se ordena sobre una copia, antes de paginar, con desempate por id
     para que el resultado sea estable, y los valores desconocidos al final. */
  function ordenar(lista, modo) {
    var copia = lista.slice();
    var porId = function (a, b) {
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    };
    /* El precio se ordena por el total del mes, el mismo que muestra la
       tarjeta: ordenar por la renta dejaba la columna de totales desordenada
       en cuanto dos avisos traían gastos comunes distintos. */
    var num = function (campo, signo) {
      var leer = campo === 'precio' ? totalMes : function (d) { return d[campo]; };
      return function (a, b) {
        var x = leer(a), y = leer(b);
        var xv = (typeof x === 'number' && isFinite(x));
        var yv = (typeof y === 'number' && isFinite(y));
        if (!xv && !yv) return porId(a, b);
        if (!xv) return 1;          // desconocido al final
        if (!yv) return -1;
        if (x !== y) return signo * (x - y);
        return porId(a, b);
      };
    };
    if (modo === 'precio_asc') copia.sort(num('precio', 1));
    else if (modo === 'precio_desc') copia.sort(num('precio', -1));
    else if (modo === 'superficie_desc') copia.sort(num('m2', -1));
    else {
      /* Mas recientes, por fecha de publicacion real. */
      copia.sort(function (a, b) {
        var x = a.publicadaEn || '', y = b.publicadaEn || '';
        if (!x && !y) return porId(a, b);
        if (!x) return 1;
        if (!y) return -1;
        if (x !== y) return x < y ? 1 : -1;
        return porId(a, b);
      });
    }
    return copia;
  }

  function debouncedFetch() {
    clearTimeout(fetchTimer);
    fetchTimer = setTimeout(fetchProperties, 150);
  }

  /* ── El estado de la búsqueda, en la URL ────────────────────────────
     Antes los filtros solo vivían en memoria: compartir el enlace de una
     búsqueda mandaba a la otra persona al listado completo, y recargar la
     página perdía todo lo escogido. Ahora la barra de direcciones es el
     estado, así que un enlace reproduce la misma búsqueda.

     Se escribe con replaceState, no pushState: cada filtro no debe dejar una
     entrada en el historial, porque entonces «atrás» exige deshacer filtro a
     filtro para salir de la página. */

  var CLAVES = {
    comuna: 'comuna', tipo: 'tipo', maxPrice: 'precio',
    rooms: 'dorm', banos: 'banos', sort: 'orden', view: 'vista', page: 'pagina'
  };

  var VISTAS = ['list', 'map'];
  /* La clave del parámetro es «vista» y los valores eran «list» y «map»:
     ?vista=lista no valía y caía en la vista guardada, que suele ser el
     mapa. Se aceptan las dos formas. */
  var VISTA_ALIAS = { lista: 'list', mapa: 'map', list: 'list', map: 'map' };

  /* Los órdenes válidos se leen del propio selector, no de una lista escrita
     aquí: escribirla a mano ya se desincronizó una vez del HTML. */
  function ordenesValidos() {
    var el = $('exp-sort');
    if (!el) return [];
    return [].slice.call(el.options).map(function (o) { return o.value; });
  }

  function enteroPositivo(v) {
    var n = parseInt(v, 10);
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  }

  function leerURL() {
    var q = new URLSearchParams(location.search);

    /* Solo se acepta lo que el explorador ya sabe mostrar. Un parámetro
       inventado no debe dejar la pantalla en un estado imposible. */
    var comuna = q.get(CLAVES.comuna);
    if (comuna && COMUNAS.indexOf(comuna) !== -1) state.comuna = comuna;

    var tipo = q.get(CLAVES.tipo);
    if (tipo && Object.prototype.hasOwnProperty.call(TIPO_LABEL, tipo)) state.tipo = tipo;

    state.maxPrice = enteroPositivo(q.get(CLAVES.maxPrice));
    state.rooms = enteroPositivo(q.get(CLAVES.rooms));
    state.banos = enteroPositivo(q.get(CLAVES.banos));

    var orden = q.get(CLAVES.sort);
    if (orden && ordenesValidos().indexOf(orden) !== -1) state.sort = orden;

    /* La vista de la URL manda sobre la guardada: el enlace es más explícito
       que la preferencia de la última visita. */
    var vista = VISTA_ALIAS[String(q.get(CLAVES.view) || '').toLowerCase()];
    if (vista && VISTAS.indexOf(vista) !== -1) state.view = vista;

    var pagina = enteroPositivo(q.get(CLAVES.page));
    if (pagina) state.page = pagina;
  }

  /* Sin esto los filtros se aplican pero los selectores salen en blanco, y la
     pantalla dice una cosa mientras la lista muestra otra. */
  function reflejarEnControles() {
    var pares = [
      ['exp-tipo', state.tipo],
      /* Estos tres llaman «cualquiera» a value="0", no a la cadena vacía.
         Con `|| ''` un 0 se convertía en '', que no es ninguna de sus
         opciones, así que el navegador dejaba selectedIndex en -1 y el
         selector salía en blanco: justo lo que esta función evita. */
      ['exp-price', String(state.maxPrice || 0)],
      ['exp-rooms', String(state.rooms || 0)],
      ['exp-bano', String(state.banos || 0)],
      ['exp-sort', state.sort]
    ];
    pares.forEach(function (par) {
      var el = $(par[0]);
      if (el) el.value = par[1];
    });
    syncComunaChips();
    renderChips();
  }

  function escribirURL() {
    if (!window.history || !history.replaceState) return;
    var q = new URLSearchParams();
    if (state.comuna) q.set(CLAVES.comuna, state.comuna);
    if (state.tipo) q.set(CLAVES.tipo, state.tipo);
    if (state.maxPrice) q.set(CLAVES.maxPrice, state.maxPrice);
    if (state.rooms) q.set(CLAVES.rooms, state.rooms);
    if (state.banos) q.set(CLAVES.banos, state.banos);
    if (state.sort && state.sort !== 'reciente') q.set(CLAVES.sort, state.sort);
    /* También cuando es la lista: sin el parámetro, recargar o compartir el
       enlace devolvía la vista guardada, que podía ser el mapa. */
    if (state.view) q.set(CLAVES.view, state.view === 'map' ? 'mapa' : 'lista');
    if (state.page > 1) q.set(CLAVES.page, state.page);

    var cadena = q.toString();
    var destino = location.pathname + (cadena ? '?' + cadena : '') + location.hash;
    if (destino !== location.pathname + location.search + location.hash) {
      history.replaceState(null, '', destino);
    }
  }

  function onFilterChange() {
    state.page = 1;
    state.active = null;
    debouncedFetch();
  }

  function filtered() {
    return DATA;
  }

  // --- Viewport filter for map sidebar ---
  function propertiesInBounds(list) {
    if (!mapReady || !map) return list;
    var bounds = map.getBounds();
    return list.filter(function (d) {
      return d.lat && d.lng && bounds.contains([d.lng, d.lat]);
    });
  }

  // --- Card HTML ---
  /* Devuelve la primera foto propia, o null. Nunca la de otra propiedad. */
  window.LOFTI_IMG = function (d) {
    if (!d || !d.photos || !d.photos.length) return null;
    var first = d.photos[0];
    return first && first.src ? first.src : first;
  };


  /* Un solo almacen de guardados. Antes esta pantalla escribia en la clave
     'lofti-favs' de localStorage mientras guardados.html y la ficha usaban
     LOFTI_DEMO_SERVICE: guardar aqui no aparecia alla, y los corazones de la
     lista no reflejaban lo ya guardado. El servicio es el que manda, porque
     es el que conoce al usuario activo; los favoritos legados no se
     atribuyen a nadie.

     El id no se convierte con parseInt: puede no ser numerico. */
  function svc() { return window.LOFTI_DEMO_SERVICE; }

  function isFav(id) {
    var S = svc();
    if (!S || typeof S.isSaved !== 'function') return false;
    try { return !!S.isSaved(id); } catch (e) { return false; }
  }

  function toggleFav(id) {
    var S = svc();
    if (!S || typeof S.toggleSave !== 'function') return false;
    try {
      var r = S.toggleSave(id);
      return !(r && r.ok === false);
    } catch (e) { return false; }
  }

  /* Lo que el arrendatario paga al mes: renta + cargo de Lofti + gastos
     comunes cuando están declarados. Es la cifra que manda en la tarjeta, así
     que es la que tiene que filtrar, ordenar y salir en el mapa. Antes el
     filtro prometía un tope sobre la renta y la tarjeta mostraba otra cifra
     más alta, y el mapa y la lista decían números distintos de lo mismo. */
  function totalMes(d) {
    var q = window.quoteMonthly({
      rentClp: d.precio, method: 'debit', gastosComunesClp: d.gastosComunes
    });
    return q.tenantTotalConGcClp !== null ? q.tenantTotalConGcClp : q.tenantTotalClp;
  }

  /* El desglose de la lista lateral del mapa. Misma fuente y mismas tres
     ramas de gastos comunes que cardHTML: 0 es «no tiene», null es «por
     confirmar», y las dos cosas se dicen distinto. */
  function desgloseLateral(d) {
    var q = window.quoteMonthly({
      rentClp: d.precio, method: 'debit', gastosComunesClp: d.gastosComunes
    });
    var t = fmt(q.rentClp) + ' de arriendo + ' + fmt(q.tenantFeeClp) + ' de Lofti';
    if (q.gastosComunesClp === null) return t + '. Gastos comunes por confirmar.';
    if (q.gastosComunesClp === 0) return t + '. Sin gastos comunes.';
    return t + ' + ' + fmt(q.gastosComunesClp) + ' de gastos comunes';
  }

  function cardHTML(d) {
    var photoSrc = (d.photos && d.photos.length) ? esc(d.photos[0].src || d.photos[0]) : null;
    var noPhoto = !photoSrc;
    /* Los montos salen de quoteMonthly, no de una suma propia: el buscador,
       guardados y la ficha tienen que decir la misma cifra al peso. */
    var q = window.quoteMonthly({ rentClp: d.precio, method: 'debit', gastosComunesClp: d.gastosComunes });
    var porLofti = q.tenantTotalClp;
    var gc = q.gastosComunesClp;
    var conGc = q.tenantTotalConGcClp;
    var total = conGc !== null ? conGc : porLofti;
    var desglose = [fmt(q.rentClp) + ' de arriendo', fmt(q.tenantFeeClp) + ' de Lofti'];
    if (gc > 0) desglose.push(fmt(gc) + ' de gastos comunes');
    var nota = conGc === null ? 'Gastos comunes por confirmar'
      : (gc > 0 ? '' : 'Sin gastos comunes');

    var details = [];
    if (d.piezas) details.push(d.piezas + (d.piezas === 1 ? ' dorm' : ' dorm'));
    /* El texto sale de d.banos, no de d.bano. El carrusel de la portada
       monta la tarjeta con el catálogo crudo, que no trae el derivado, y
       la línea quedaba «3 dorm ·  · 74 m²» con el hueco a la vista. */
    if (d.banos) details.push(d.banos === 1 ? '1 baño' : d.banos + ' baños');
    if (d.m2) details.push(d.m2 + ' m²');

    return '<a class="exp-link" href="propiedad?id=' + encodeURIComponent(d.id) + '">'
      + '<div class="exp-photo" style="background:' + (TINT[d.comuna] || 'var(--surface)') + '">'
      + (noPhoto
        ? '<div class="exp-no-photo"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-house"/></svg><span>Sin fotografías</span></div>'
        : '<img class="exp-img" src="' + photoSrc + '" alt="' + esc(d.titulo) + '" loading="lazy">')
      /* La foto va limpia. Antes llevaba «Ejemplo» y «Demo», que dicen lo
         mismo dos veces, y el tipo de vivienda, que ya está en el título y
         chocaba con el corazón en pantallas angostas. Que los resultados son
         ficticios lo dice la línea del conteo, también al filtrar. */
      + '</div>'
      + '<div class="exp-body">'
      + '<h3>' + esc(d.titulo) + '</h3>'
      + '<p class="exp-comuna">' + esc(d.comuna) + '</p>'
      + '<p class="exp-details">' + details.join(' · ') + '</p>'
      /* La cifra grande es la que el arrendatario paga, no la renta: con la
         renta arriba comparaba mal durante todo el recorrido. Debajo va el
         desglose con el cargo de Lofti nombrado, una vez, sin repetir el
         mismo número con dos etiquetas. «Por Lofti» se leía como cobrado
         por Lofti. Sin gastos comunes declarados no se inventa un total. */
      + '<div class="exp-price">' + fmt(total) + ' <span>/mes</span></div>'
      + '<p class="exp-total">' + desglose.join(' + ')
      + (nota ? '<span class="exp-total-hint">' + nota + '</span>' : '')
      + '</p>'
      + '</div></a>'
      + botonFav(d);
  }

  function nombreFav(guardada, titulo) {
    return guardada ? ('Quitar ' + titulo + ' de guardados') : ('Guardar ' + titulo);
  }

  function botonFav(d) {
    var guardada = isFav(d.id);
    return '<button type="button" class="exp-fav' + (guardada ? ' exp-fav--active' : '') + '"'
      + ' aria-pressed="' + (guardada ? 'true' : 'false') + '"'
      + ' aria-label="' + esc(nombreFav(guardada, d.titulo)) + '">'
      + '<svg width="20" height="20" viewBox="0 0 256 256" aria-hidden="true"><path d="M240,98a57.63,57.63,0,0,1-17,41L128,236,33,139A58,58,0,0,1,114.8,57.2a57.5,57.5,0,0,1,13.2,12.6,57.76,57.76,0,0,1,96-20.74A57.56,57.56,0,0,1,240,98Z"/></svg>'
      + '</button>';
  }

  function pintarFav(btn, guardada, titulo) {
    btn.classList.toggle('exp-fav--active', guardada);
    btn.setAttribute('aria-pressed', guardada ? 'true' : 'false');
    btn.setAttribute('aria-label', nombreFav(guardada, titulo));
  }

  // --- Loading skeleton ---
  function renderLoading() {
    var grid = $('exp-list');
    if (!grid || state.view !== 'list') return;
    grid.innerHTML = '';
    for (var i = 0; i < 6; i++) {
      var el = document.createElement('div');
      el.className = 'exp-card exp-skeleton';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="exp-skeleton-photo"></div><div class="exp-skeleton-body"><div class="exp-skeleton-line exp-skeleton-line--title"></div><div class="exp-skeleton-line exp-skeleton-line--meta"></div><div class="exp-skeleton-line exp-skeleton-line--price"></div></div>';
      grid.appendChild(el);
    }
    var countEl = $('exp-count');
    if (countEl) countEl.textContent = 'Buscando...';
  }

  // --- Error state ---
  function renderError() {
    var grid = $('exp-list');
    if (!grid) return;
    grid.innerHTML = '<div class="exp-empty">'
      + '<div class="exp-empty-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-warn"/></svg></div>'
      + '<p class="exp-empty-title">Error de conexión</p>'
      + '<p class="exp-empty-desc">No pudimos cargar las propiedades. Revisa tu conexión e intenta de nuevo.</p>'
      + '<button type="button" class="btn btn-brand btn-sm" id="exp-retry">Reintentar</button>'
      + '</div>';
    var retryBtn = $('exp-retry');
    if (retryBtn) retryBtn.addEventListener('click', fetchProperties);
  }

  // --- Mapa: MapLibre GL sobre teselas de OpenFreeMap (§29-§31) ---
  /* La librería se sirve desde el propio dominio: ningún origen externo en
     script-src. Solo las teselas salen a tiles.openfreemap.org. */
  function loadMapLibre(callback) {
    if (window.maplibregl) { callback(); return; }
    if (mapLoading) {
      var id = setInterval(function () {
        if (window.maplibregl) { clearInterval(id); callback(); }
      }, 50);
      return;
    }
    mapLoading = true;

    if (!document.querySelector('link[href="vendor/maplibre-gl.css"]')) {
      var lk = document.createElement('link');
      lk.rel = 'stylesheet'; lk.href = 'vendor/maplibre-gl.css';
      document.head.appendChild(lk);
    }

    var sc = document.createElement('script');
    sc.src = 'vendor/maplibre-gl.js';
    sc.onload = callback;
    sc.onerror = function () {
      mapLoading = false; mapStarted = false;
      mapFailed('No se pudo cargar el mapa.');
    };
    document.head.appendChild(sc);
  }

  /* La lista es la vista principal: si el mapa falla, la búsqueda sigue. §32 */
  function mapFailed(reason) {
    hideMapLoading();
    var el = $('exp-map');
    if (!el) return;
    el.innerHTML = '<div class="map-failed">'
      + '<p><strong>' + esc(reason) + '</strong></p>'
      + '<p>Puedes seguir buscando en la lista: están las mismas viviendas, con los mismos filtros.</p>'
      + '<button type="button" class="btn btn-ghost btn-sm" id="map-to-list">Ver la lista</button>'
      + '</div>';
    var btn = document.getElementById('map-to-list');
    if (btn) btn.addEventListener('click', function () { setView('list'); });
  }

  function initMap() {
    if (mapReady) return;

    try {
      map = new maplibregl.Map({
        container: 'exp-map',
        style: 'map/lofti-light.json',
        center: mapCenter,
        zoom: 11,
        attributionControl: false,
        scrollZoom: false,
        /* Sin inclinación ni rotación: un plano de ciudad se lee derecho. */
        pitchWithRotate: false,
        dragRotate: false,
        touchZoomRotate: false
      });
    } catch (e) {
      mapStarted = false;
      mapFailed('No se pudo iniciar el mapa.');
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    /* La atribución la arma MapLibre con el texto que exige OpenFreeMap. No se
       traduce ni se reescribe: es la mención obligatoria, no copy nuestro. */
    map.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-right');

    map.on('error', function (e) {
      /* Un error de una tesela suelta no tumba el mapa; uno del estilo sí. */
      if (e && e.sourceId) return;
      mapFailed('El mapa no está disponible en este momento.');
    });

    map.on('moveend', function () {
      if (isPanningTo) { isPanningTo = false; }
      clearTimeout(moveendTimer);
      moveendTimer = setTimeout(renderMapSidebar, 200);
    });

    mapReady = true;
  }

  function showMapLoading() {
    var el = $('exp-map');
    if (!el || el.querySelector('.map-loading-overlay')) return;
    var ov = document.createElement('div');
    ov.className = 'map-loading-overlay';
    ov.innerHTML = '<div class="map-loading-spinner"></div><span>Cargando mapa...</span>';
    el.appendChild(ov);
  }

  function hideMapLoading() {
    var el = $('exp-map');
    if (!el) return;
    var ov = el.querySelector('.map-loading-overlay');
    if (ov) ov.remove();
  }

  function ensureMap() {
    /* mapReady solo se enciende al final de initMap. Sin esta marca, dos
       llamadas seguidas construyen dos mapas sobre el mismo contenedor y el
       segundo nunca pide teselas. */
    if (mapReady || mapStarted) return;
    mapStarted = true;
    showMapLoading();
    loadMapLibre(function () {
      initMap();
      if (!mapReady) return;
      /* Los marcadores esperan al estilo: antes de load no hay dónde ponerlos.
         Si el estilo ya terminó de cargar, 'load' no vuelve a dispararse. */
      function paint() {
        hideMapLoading();
        syncMap(filtered());
        fitPoints();
        renderMapSidebar();
      }
      if (map.loaded()) paint(); else map.on('load', paint);
    });
  }

  function fitPoints() {
    if (!mapReady || !map) return;
    var list = filtered().filter(function (d) { return d.lat && d.lng; });
    if (!list.length) { map.jumpTo({ center: mapCenter, zoom: 11 }); renderMapSidebar(); return; }

    var b = new maplibregl.LngLatBounds([list[0].lng, list[0].lat], [list[0].lng, list[0].lat]);
    list.forEach(function (d) { b.extend([d.lng, d.lat]); });

    /* El encuadre depende del tamaño real del lienzo: en móvil, un margen fijo
       de 64 px no cabe y el mapa termina lejos de las viviendas. */
    map.resize();
    var box = map.getContainer().getBoundingClientRect();
    var pad = Math.max(16, Math.min(64, Math.floor(Math.min(box.width, box.height) * 0.12)));
    /* El pin se dibuja hacia arriba desde su ancla (translate(-50%,-100%)),
       así que con el margen igual por los cuatro lados el más al norte nacía
       recortado fuera del lienzo. Arriba cabe el alto del pin. */
    map.fitBounds(b, { padding: { top: pad + 44, bottom: pad, left: pad, right: pad },
                       maxZoom: 14, animate: false });
  }

  function syncMap(list) {
    if (!mapReady) { ensureMap(); return; }

    Object.keys(markers).forEach(function (id) { markers[id].remove(); });
    markers = {};

    list.forEach(function (d) {
      if (!d.lat || !d.lng) return;
      var zoneLabel = (TIPO_LABEL[d.tipo] || '') + ' en ' + d.comuna;

      /* Un botón de verdad: se alcanza con el teclado y se anuncia. */
      var pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'map-price-pin' + (state.active === d.id ? ' active' : '');
      pin.textContent = fmtK(totalMes(d));
      pin.title = zoneLabel;
      pin.setAttribute('aria-label', zoneLabel + ', ' + fmt(totalMes(d)) + ' al mes, todo incluido');

      pin.addEventListener('click', function (e) {
        e.stopPropagation();
        state.active = d.id;
        updatePinStyles();
        renderMapSidebar();
        highlightSidebarCard(d.id);
        scrollSidebarToCard(d.id);
      });

      /* Orden de apilado por latitud: el que está más al sur se dibuja más
         abajo en pantalla y va delante, como en el mundo. Sin esto el orden
         lo decidía el catálogo y los pines se tapaban al azar.
         (90 - lat) y no (lat + 90): en el hemisferio sur la latitud es
         negativa, así que más al sur es un número menor y hay que darle la
         vuelta para que le toque el z-index mayor.
         Variable y no z-index directo: un estilo en línea ganaría a la regla
         de :hover, que es la que sube el pin tapado. */
      pin.style.setProperty('--pin-z', String(Math.round((90 - d.lat) * 100)));

      markers[d.id] = new maplibregl.Marker({ element: pin })
        .setLngLat([d.lng, d.lat])
        .addTo(map);
    });

    map.resize();
  }

  function sidebarCardHTML(d) {
    var src = window.LOFTI_IMG(d);
    /* El mismo desglose que la tarjeta de la rejilla: en el mapa salía solo
       el total, que es justo donde más falta hace saber de qué se compone.
       La insignia «(demo)» se va por lo mismo que en la rejilla: que son
       ejemplos lo dice la línea del conteo, también al filtrar. */
    return (src
        ? '<img class="sb-photo" src="' + esc(src) + '" alt="' + esc(d.titulo) + '" loading="lazy">'
        : '<div class="sb-photo sb-photo--empty"><span>Sin fotografías</span></div>')
      + '<div class="sb-body">'
      + '<span class="sb-title">' + esc(d.titulo) + '</span>'
      + '<span class="sb-meta">' + d.piezas + ' dorm · ' + esc(d.bano) + ' · ' + d.m2 + ' m²</span>'
      + '<span class="sb-price">' + fmt(totalMes(d)) + ' /mes</span>'
      /* Misma fuente que cardHTML: la tarifa sale de quoteMonthly, y los
         gastos comunes sin declarar se dicen. Sin el aviso, el precio del
         mapa parecia el total final cuando no lo era. */
      + '<span class="sb-desglose">' + desgloseLateral(d) + '</span>'
      + '</div>';
  }

  function renderMapSidebar() {
    var sidebar = $('map-results-list');
    var countEl = $('map-visible-count');
    if (!sidebar) return;

    var allFiltered = filtered();
    var visible = propertiesInBounds(allFiltered);

    if (countEl) {
      countEl.textContent = visible.length + (visible.length === 1 ? ' vivienda visible' : ' viviendas visibles');
    }

    sidebar.innerHTML = '';
    if (visible.length === 0) {
      sidebar.innerHTML = '<p class="map-results__empty">No hay viviendas en esta zona del mapa. Mueve el mapa o ajusta los filtros.</p>';
      return;
    }

    visible.forEach(function (d) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'map-sidebar-card';
      el.setAttribute('data-id', d.id);
      if (state.active === d.id) el.classList.add('active');
      el.innerHTML = sidebarCardHTML(d);
      el.__lofti = d;
      el.addEventListener('click', function () {
        state.active = d.id;
        isPanningTo = true;
        map.panTo([d.lng, d.lat], { animate: true });
        highlightSidebarCard(d.id);
        updatePinStyles();
        if (window.openProp) window.openProp(this.__lofti);
      });
      sidebar.appendChild(el);
    });
  }

  function highlightSidebarCard(id) {
    var sidebar = $('map-results-list');
    if (!sidebar) return;
    var cards = sidebar.querySelectorAll('.map-sidebar-card');
    cards.forEach(function (c) {
      c.classList.toggle('active', c.getAttribute('data-id') == id);
    });
    updatePinStyles();
  }

  function scrollSidebarToCard(id) {
    var scroll = $('map-results-list');
    if (!scroll) return;
    var card = scroll.querySelector('[data-id="' + id + '"]');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function updatePinStyles() {
    Object.keys(markers).forEach(function (id) {
      var mk = markers[id];
      var pin = mk.getElement();
      if (!pin) return;
      if (Number(id) === state.active) {
        pin.classList.add('active');
      } else {
        pin.classList.remove('active');
      }
    });
  }

  // --- Active filter chips ---
  function renderChips() {
    var container = $('exp-active-chips');
    if (!container) return;
    container.innerHTML = '';
    var hasFilter = false;

    if (state.comuna) {
      hasFilter = true;
      container.appendChild(makeChip(state.comuna, function () { state.comuna = null; syncComunaChips(); }));
    }
    if (state.tipo) {
      hasFilter = true;
      container.appendChild(makeChip(TIPO_LABEL[state.tipo] || state.tipo, function () { state.tipo = ''; $('exp-tipo').value = ''; }));
    }
    if (state.maxPrice) {
      hasFilter = true;
      container.appendChild(makeChip('Hasta ' + fmt(state.maxPrice), function () { state.maxPrice = 0; $('exp-price').value = '0'; }));
    }
    if (state.rooms) {
      hasFilter = true;
      var label = state.rooms >= 3 ? '3+ dorm' : state.rooms + (state.rooms === 1 ? ' dorm' : ' dorm');
      container.appendChild(makeChip(label, function () { state.rooms = 0; $('exp-rooms').value = '0'; }));
    }
    if (state.banos) {
      hasFilter = true;
      var blabel = state.banos >= 2 ? '2+ baños' : '1 baño';
      container.appendChild(makeChip(blabel, function () { state.banos = 0; $('exp-bano').value = '0'; }));
    }

    container.hidden = !hasFilter;
    var clearBtn = $('exp-clear-filters');
    if (clearBtn) clearBtn.hidden = !hasFilter;
  }

  function makeChip(text, onRemove) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'exp-active-chip';
    btn.innerHTML = esc(text) + ' <svg width="12" height="12" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-miss"/></svg>';
    btn.addEventListener('click', function () {
      onRemove();
      onFilterChange();
    });
    return btn;
  }

  function clearAllFilters() {
    state.comuna = null;
    state.maxPrice = 0;
    state.rooms = 0;
    state.tipo = '';
    state.banos = 0;
    state.active = null;
    syncComunaChips();
    $('exp-tipo').value = '';
    $('exp-price').value = '0';
    $('exp-rooms').value = '0';
    $('exp-bano').value = '0';
    onFilterChange();
  }

  function syncComunaChips() {
    var cc = $('exp-communes');
    if (!cc) return;
    Array.prototype.forEach.call(cc.children, function (ch) {
      ch.setAttribute('aria-pressed', ch.textContent === state.comuna ? 'true' : 'false');
    });
  }

  // --- Pagination ---
  function renderPagination() {
    var container = $('exp-pagination');
    if (!container) return;
    if (state.pages <= 1) { container.hidden = true; return; }
    container.hidden = false;
    container.innerHTML = '';

    if (state.page > 1) {
      var prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'exp-page-btn';
      prev.textContent = 'Anterior';
      prev.addEventListener('click', function () { state.page--; fetchProperties(); });
      container.appendChild(prev);
    }

    var info = document.createElement('span');
    info.className = 'exp-page-info';
    info.textContent = 'Página ' + state.page + ' de ' + state.pages;
    container.appendChild(info);

    if (state.page < state.pages) {
      var next = document.createElement('button');
      next.type = 'button';
      next.className = 'exp-page-btn';
      next.textContent = 'Siguiente';
      next.addEventListener('click', function () { state.page++; fetchProperties(); });
      container.appendChild(next);
    }
  }

  // --- View switching ---
  function setView(v) {
    state.view = v;
    saveView(v);
    escribirURL();
    $('exp-v-list').setAttribute('aria-pressed', v === 'list' ? 'true' : 'false');
    $('exp-v-map').setAttribute('aria-pressed', v === 'map' ? 'true' : 'false');
    $('exp-list').hidden = v !== 'list';
    $('exp-map-wrap').hidden = v !== 'map';
    render();
    if (v === 'map') {
      setTimeout(function () {
        ensureMap();
        if (mapReady) {
          map.resize();
          fitPoints();
          renderMapSidebar();
        }
      }, 80);
    }
  }

  // --- Main render ---
  function render() {
    if (state.loading) return;

    if (state.error) {
      renderError();
      return;
    }

    var list = filtered();
    var countEl = $('exp-count');
    if (countEl) {
      /* Cuenta lo que hay en pantalla, no el catálogo entero: con un filtro
         puesto decía «9 propiedades» sobre dos tarjetas. Y lleva «de ejemplo»
         siempre que todas lo sean, que es como se avisa de que son ficticias
         ahora que las tarjetas no llevan distintivo. */
      var n = list.length;
      var todasDemo = n > 0 && list.every(function (d) { return d.demo; });
      var countText = n + (n === 1 ? ' propiedad' : ' propiedades');
      if (todasDemo) countText += ' de ejemplo';
      if (state.comuna) countText += ' en ' + state.comuna;
      countEl.textContent = countText;
    }

    renderChips();

    // List view
    var grid = $('exp-list');
    if (grid && state.view === 'list') {
      grid.innerHTML = '';
      if (list.length === 0) {
        grid.innerHTML = '<div class="exp-empty">'
          + '<div class="exp-empty-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>'
          + '<p class="exp-empty-title">Sin resultados</p>'
          + '<p class="exp-empty-desc">Prueba con otra comuna, otro tipo de vivienda o un precio mayor.</p>'
          + '<button type="button" class="btn btn-ghost btn-sm" data-action="clear-filters">Limpiar filtros</button>'
          + '</div>';
        grid.querySelector('[data-action="clear-filters"]').addEventListener('click', function() { var b = $('exp-clear-filters'); if (b) b.click(); });
      }
      list.forEach(function (d) {
        /* Antes era un <button> que contenia otro <button>: HTML invalido, y
           el corazon dependia de parar la propagacion. Ahora la tarjeta es un
           article con un enlace real —se puede abrir en otra pestana— y el
           corazon es su hermano, no su hijo. */
        var el = document.createElement('article');
        el.className = 'exp-card';
        el.innerHTML = cardHTML(d);
        el.__lofti = d;

        var enlace = el.querySelector('.exp-link');
        if (enlace) {
          enlace.addEventListener('click', function (ev) {
            /* Con Ctrl, Cmd o rueda, que el navegador haga lo suyo. */
            if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return;
            if (window.openProp) { ev.preventDefault(); window.openProp(d); }
          });
        }

        var fav = el.querySelector('.exp-fav');
        if (fav) {
          fav.addEventListener('click', function (ev) {
            ev.preventDefault();
            var antes = fav.getAttribute('aria-pressed') === 'true';
            /* Se pinta al instante y se deshace si el guardado falla. */
            pintarFav(fav, !antes, d.titulo);
            if (!toggleFav(d.id)) {
              pintarFav(fav, antes, d.titulo);
              if (typeof loftiToast === 'function') loftiToast('No pudimos guardar esta vivienda.', 3000);
            }
          });
        }
        grid.appendChild(el);
      });
    }

    // Pagination
    renderPagination();

    // Map view: sync markers + sidebar
    if (state.view === 'map' && mapReady) {
      syncMap(list);
      renderMapSidebar();
    }
  }

  // --- Init ---
  function init() {
    /* La fila va antes del guardia de abajo: hay páginas con carrusel y sin
       buscador, y ahí init se iba sin montar nada. */
    iniciaCarruseles();

    var cc = $('exp-communes');
    if (!cc) return;

    COMUNAS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'exp-chip';
      b.textContent = c;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        state.comuna = (state.comuna === c) ? null : c;
        syncComunaChips();
        onFilterChange();
      });
      cc.appendChild(b);
    });

    $('exp-tipo').addEventListener('change', function (e) { state.tipo = e.target.value; onFilterChange(); });
    $('exp-price').addEventListener('change', function (e) { state.maxPrice = +e.target.value; onFilterChange(); });
    $('exp-rooms').addEventListener('change', function (e) { state.rooms = +e.target.value; onFilterChange(); });
    $('exp-bano').addEventListener('change', function (e) { state.banos = +e.target.value; onFilterChange(); });

    var sortEl = $('exp-sort');
    if (sortEl) {
      sortEl.addEventListener('change', function (e) { state.sort = e.target.value; onFilterChange(); });
    }

    $('exp-v-list').addEventListener('click', function () { setView('list'); });
    $('exp-v-map').addEventListener('click', function () { setView('map'); });

    var clearBtn = $('exp-clear-filters');
    if (clearBtn) clearBtn.addEventListener('click', clearAllFilters);

    /* La URL se lee después de montar los controles y antes del primer
       fetch, para que los selectores muestren lo que el enlace pedía. */
    state.view = savedView();
    leerURL();
    reflejarEnControles();
    setView(state.view);
    fetchProperties();

    /* Precargar la librería solo si el mapa es la vista elegida: son 900 KB
       que quien se queda en la lista no necesita. */
    if (state.view === 'map') loadMapLibre(function () {});
  }

  /* ── Fila de viviendas con desplazamiento ────────────────────────────
     Una tira horizontal con las mismas tarjetas del buscador. No sustituye
     a la lista de resultados: ahí se recorren veinte viviendas y una tira
     las esconde. Esto es una muestra, con un enlace a la búsqueda entera.
     Monta la tarjeta con cardHTML para que el precio, el corazón y el
     escapado sean exactamente los del buscador, sin una segunda copia. */
  function montaCarrusel(contenedor, cuantas) {
    var s = svc();
    if (!s || !contenedor) return 0;
    var lista = (s.catalog() || [])
      .filter(function (d) { return d.status === 'published'; })
      .sort(function (a, b) { return String(b.publicadaEn).localeCompare(String(a.publicadaEn)); })
      .slice(0, cuantas || 8);

    contenedor.innerHTML = '';
    lista.forEach(function (d) {
      var el = document.createElement('article');
      el.className = 'exp-card';
      el.innerHTML = cardHTML(d);
      var fav = el.querySelector('.exp-fav');
      if (fav) {
        fav.addEventListener('click', function (ev) {
          ev.preventDefault();
          var antes = fav.getAttribute('aria-pressed') === 'true';
          pintarFav(fav, !antes, d.titulo);
          if (!toggleFav(d.id)) {
            pintarFav(fav, antes, d.titulo);
            if (typeof loftiToast === 'function') loftiToast('No pudimos guardar esta vivienda.', 3000);
          }
        });
      }
      contenedor.appendChild(el);
    });
    return lista.length;
  }

  function iniciaCarruseles() {
    var cajas = document.querySelectorAll('[data-carrusel]');
    Array.prototype.forEach.call(cajas, function (caja) {
      var pista = caja.querySelector('.carrusel-pista');
      var n = montaCarrusel(pista, parseInt(caja.dataset.carrusel, 10) || 8);
      /* Nace oculta: sin catálogo, o si este script no llega, no se ve un
         titular sobre una fila vacía. */
      if (!n) { caja.hidden = true; return; }
      caja.hidden = false;

      var atras = caja.querySelector('[data-ir="atras"]');
      var alante = caja.querySelector('[data-ir="alante"]');
      if (!atras || !alante) return;

      /* Un paso es una tarjeta más su separación, medido de la propia
         tarjeta: si el ancho cambia en otro tamaño de pantalla, el paso
         cambia con él. */
      function paso() {
        var t = pista.querySelector('.exp-card');
        if (!t) return 260;
        var sep = parseFloat(getComputedStyle(pista).columnGap) || 0;
        return t.getBoundingClientRect().width + sep;
      }
      /* Con scrollBy, dos pulsaciones seguidas se pisan: la segunda parte de
         donde va la animación, no de donde debería acabar. Se calcula el
         destino desde la tarjeta en la que estamos y se va allí. */
      function mueve(signo) {
        var p = paso();
        var rel = parseFloat(getComputedStyle(pista).paddingLeft) || 0;
        var i = Math.round((pista.scrollLeft - rel) / p);
        var max = Math.max(0, Math.ceil((pista.scrollWidth - pista.clientWidth - rel) / p));
        var destino = Math.min(max, Math.max(0, i + signo));
        pista.scrollTo({
          left: destino * p + rel,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
      }
      atras.addEventListener('click', function () { mueve(-1); });
      alante.addEventListener('click', function () { mueve(1); });

      /* En los extremos el botón se desactiva: pulsarlo y que no pase nada
         no dice si la fila se acabó o si algo falló. */
      /* Solo escribe cuando el estado cambia. Escribirlo en cada evento de
         scroll provocaba un recálculo de estilo por fotograma que ahogaba
         la propia animación: la fila avanzaba diez píxeles por segundo. */
      function pon(btn, val) { if (btn.disabled !== val) btn.disabled = val; }
      function revisa() {
        var rel = parseFloat(getComputedStyle(pista).paddingLeft) || 0;
        var fin = pista.scrollWidth - pista.clientWidth;
        pon(atras, pista.scrollLeft <= rel + 1);
        pon(alante, pista.scrollLeft >= fin - 1);
      }
      pista.addEventListener('scroll', revisa, { passive: true });
      window.addEventListener('resize', revisa);
      /* La primera revisión corre antes de que las tarjetas tengan ancho:
         scrollWidth vale lo mismo que clientWidth y el botón de avanzar
         nacería desactivado para siempre, porque sin desplazamiento nadie
         vuelve a mirarlo. Se repite cuando las fotos ya ocupan su sitio. */
      window.addEventListener('load', revisa);
      revisa();
    });
  }

  if (!window.__loftiExplorerReady) {
    window.__loftiExplorerReady = true;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
