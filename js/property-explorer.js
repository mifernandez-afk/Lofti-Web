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
  var IMGS = ['img/ejemplo__requisitos_de_una_pie.webp', 'img/card.webp', 'img/ejemplo_de_publicaci_n.webp', 'img/img_15.webp'];
  var API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '';
  var DATA = [];
  var TIPO_LABEL = window.LOFTI_PROPERTY_TYPES || { departamento: 'Departamento', casa: 'Casa', habitacion: 'Pieza o habitación', estudio: 'Estudio' };
  var COMUNAS = window.LOFTI_EXPLORER_COMUNAS || ['Providencia', 'Ñuñoa', 'Santiago', 'Las Condes', 'La Florida', 'Macul'];
  var STORAGE_KEY = 'lofti.propertyView';

  var DEMO_DATA = [
    { id: 1, titulo: 'Departamento luminoso en Providencia', comuna: 'Providencia', tipo: 'departamento', precio: 420000, piezas: 2, m2: 48, bano: '1 baño', banos: 1, lat: -33.432, lng: -70.614, demo: true },
    { id: 2, titulo: 'Departamento en Ñuñoa, cerca del metro', comuna: 'Ñuñoa', tipo: 'departamento', precio: 380000, piezas: 2, m2: 52, bano: '1 baño', banos: 1, lat: -33.456, lng: -70.598, demo: true },
    { id: 3, titulo: 'Casa familiar en Las Condes', comuna: 'Las Condes', tipo: 'casa', precio: 590000, piezas: 3, m2: 74, bano: '2 baños', banos: 2, lat: -33.414, lng: -70.575, demo: true },
    { id: 4, titulo: 'Estudio en Santiago Centro', comuna: 'Santiago', tipo: 'estudio', precio: 270000, piezas: 1, m2: 34, bano: '1 baño', banos: 1, lat: -33.446, lng: -70.656, demo: true },
    { id: 5, titulo: 'Casa con terraza en Macul', comuna: 'Macul', tipo: 'casa', precio: 450000, piezas: 3, m2: 68, bano: '2 baños', banos: 2, lat: -33.489, lng: -70.599, demo: true },
    { id: 6, titulo: 'Habitación luminosa en Providencia', comuna: 'Providencia', tipo: 'habitacion', precio: 330000, piezas: 1, m2: 16, bano: 'baño compartido', banos: 1, lat: -33.429, lng: -70.610, demo: true },
    { id: 7, titulo: 'Habitación amplia en Ñuñoa', comuna: 'Ñuñoa', tipo: 'habitacion', precio: 260000, piezas: 1, m2: 14, bano: 'baño privado', banos: 1, lat: -33.453, lng: -70.601, demo: true },
    { id: 8, titulo: 'Departamento en Santiago, buen metro', comuna: 'Santiago', tipo: 'departamento', precio: 340000, piezas: 2, m2: 50, bano: '1 baño', banos: 1, lat: -33.449, lng: -70.651, demo: true }
  ];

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

  var leafletMap = null, markerLayer = null, markers = {}, mapReady = false;
  var leafletCenter = [-33.4489, -70.6293];
  var leafletLoading = false;
  var isPanningTo = false;
  var moveendTimer = null;
  var fetchTimer = null;

  function geo(d) { return [Number(d.lat), Number(d.lng)]; }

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
      ownerName: p.owner ? p.owner.name : '', ownerVerified: p.owner ? p.owner.verified : false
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
    clearTimeout(fetchTimer);
    state.loading = true;
    state.error = null;
    renderLoading();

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
      console.warn('Properties API unavailable, using demo data:', err);
      state.isDemo = true;
      state.loading = false;
      DATA = filteredDemo();
      state.total = DATA.length;
      state.pages = 1;
      state.page = 1;
      showDemoBanner();
      render();
    });
  }

  function filteredDemo() {
    return DEMO_DATA.filter(function (d) {
      if (state.comuna && d.comuna !== state.comuna) return false;
      if (state.maxPrice && d.precio > state.maxPrice) return false;
      if (state.tipo && d.tipo !== state.tipo) return false;
      if (state.banos === 1 && d.banos !== 1) return false;
      if (state.banos >= 2 && d.banos < 2) return false;
      if (state.rooms >= 3 && d.piezas < 3) return false;
      if (state.rooms && state.rooms < 3 && d.piezas !== state.rooms) return false;
      return true;
    });
  }

  function debouncedFetch() {
    clearTimeout(fetchTimer);
    fetchTimer = setTimeout(fetchProperties, 150);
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
    if (!mapReady || !leafletMap) return list;
    var bounds = leafletMap.getBounds();
    return list.filter(function (d) {
      return d.lat && d.lng && bounds.contains(L.latLng(d.lat, d.lng));
    });
  }

  // --- Card HTML ---
  window.LOFTI_IMG = function (d) { return IMGS[(d.id - 1) % IMGS.length]; };

  function showDemoBanner() {
    var grid = $('exp-list');
    if (!grid) return;
    var wrap = grid.parentElement;
    if (wrap && !wrap.querySelector('.demo-banner')) {
      var b = document.createElement('div');
      b.className = 'demo-banner';
      b.setAttribute('role', 'status');
      b.textContent = 'Datos de demostración — las viviendas, precios y ubicaciones son ficticios.';
      wrap.insertBefore(b, wrap.firstChild);
    }
  }

  function isFav(id) {
    try { var f = JSON.parse(localStorage.getItem('lofti-favs') || '[]'); return f.indexOf(id) !== -1; } catch(e) { return false; }
  }
  function toggleFav(id) {
    try {
      var f = JSON.parse(localStorage.getItem('lofti-favs') || '[]');
      var idx = f.indexOf(id);
      if (idx === -1) f.push(id); else f.splice(idx, 1);
      localStorage.setItem('lofti-favs', JSON.stringify(f));
    } catch(e) {}
  }

  function cardHTML(d) {
    var demoBadge = d.demo ? '<span class="exp-badge exp-badge--demo">Demo</span>' : '';
    var favCls = isFav(d.id) ? ' exp-fav--active' : '';
    var photoSrc = (d.photos && d.photos.length) ? esc(d.photos[0]) : IMGS[(d.id - 1) % IMGS.length];
    var noPhoto = (!d.photos || !d.photos.length) && !d.demo;
    var totalEstimate = d.precio + 10000;

    var details = [];
    if (d.piezas) details.push(d.piezas + (d.piezas === 1 ? ' dorm' : ' dorm'));
    if (d.banos) details.push(d.bano);
    if (d.m2) details.push(d.m2 + ' m²');

    return '<div class="exp-photo" style="background:' + (TINT[d.comuna] || 'var(--surface)') + '">'
      + (noPhoto
        ? '<div class="exp-no-photo"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-house"/></svg><span>Sin foto</span></div>'
        : '<img class="exp-img" src="' + photoSrc + '" alt="' + esc(d.titulo) + '" loading="lazy">')
      + (d.demo ? '<span class="exp-badge">Ejemplo</span>' : '') + demoBadge
      + '<button type="button" class="exp-fav' + favCls + '" data-fav="' + d.id + '" aria-label="Guardar propiedad">'
      + '<svg width="20" height="20" viewBox="0 0 256 256"><path d="M240,98a57.63,57.63,0,0,1-17,41L128,236,33,139A58,58,0,0,1,114.8,57.2a57.5,57.5,0,0,1,13.2,12.6,57.76,57.76,0,0,1,96-20.74A57.56,57.56,0,0,1,240,98Z"/></svg>'
      + '</button>'
      + '<span class="exp-tag">' + esc(TIPO_LABEL[d.tipo] || d.tipo || '') + '</span>'
      + '</div>'
      + '<div class="exp-body">'
      + '<h3>' + esc(d.titulo) + '</h3>'
      + '<p class="exp-comuna">' + esc(d.comuna) + '</p>'
      + '<p class="exp-details">' + details.join(' · ') + '</p>'
      + '<div class="exp-price">' + fmt(d.precio) + ' <span>/mes</span></div>'
      + '<p class="exp-total">Costo total estimado: ' + fmt(totalEstimate) + '/mes <span class="exp-total-hint">(arriendo + comisión Lofti)</span></p>'
      + '</div>';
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

  // --- Leaflet ---
  function loadLeaflet(callback) {
    if (window.L) { callback(); return; }
    if (leafletLoading) {
      var id = setInterval(function () { if (window.L) { clearInterval(id); callback(); } }, 50);
      return;
    }
    leafletLoading = true;
    if (!document.querySelector('link[href="css/leaflet.css"]')) {
      var lk = document.createElement('link');
      lk.rel = 'stylesheet'; lk.href = 'css/leaflet.css';
      document.head.appendChild(lk);
    }
    var s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';
    s.crossOrigin = 'anonymous';
    s.onload = callback;
    s.onerror = function () {
      leafletLoading = false;
      var el = $('exp-map');
      if (el) el.textContent = 'No se pudo cargar el mapa. Revisa tu conexión a Internet.';
    };
    document.head.appendChild(s);
  }

  function initMap() {
    if (mapReady) return;
    leafletMap = L.map('exp-map', { scrollWheelZoom: false, zoomControl: true }).setView(leafletCenter, 12);
    var tl = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    }).addTo(leafletMap);

    var note = document.createElement('div');
    note.className = 'map-fallback';
    note.hidden = true;
    note.textContent = 'El mapa de calles se carga en el sitio web publicado. En esta vista previa se muestran solo las ubicaciones.';
    document.getElementById('exp-map').appendChild(note);
    tl.on('tileerror', function () { note.hidden = false; });

    markerLayer = L.layerGroup().addTo(leafletMap);
    mapReady = true;

    leafletMap.on('moveend', function () {
      if (isPanningTo) { isPanningTo = false; }
      clearTimeout(moveendTimer);
      moveendTimer = setTimeout(function () {
        renderMapSidebar();
      }, 200);
    });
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
    if (mapReady) return;
    showMapLoading();
    loadLeaflet(function () {
      hideMapLoading();
      initMap();
      syncMap(filtered());
      fitPoints();
      setTimeout(renderMapSidebar, 300);
    });
  }

  function fitPoints() {
    if (!mapReady) return;
    var list = filtered().filter(function (d) { return d.lat && d.lng; });
    if (!list.length) { leafletMap.setView(leafletCenter, 12); renderMapSidebar(); return; }
    leafletMap.fitBounds(L.latLngBounds(list.map(geo)).pad(.4), { maxZoom: 13, animate: false });
  }

  function syncMap(list) {
    if (!mapReady) { ensureMap(); return; }
    markerLayer.clearLayers();
    markers = {};
    list.forEach(function (d) {
      if (!d.lat || !d.lng) return;
      var sel = state.active === d.id;
      var icon = L.divIcon({
        html: '<span>' + fmtK(d.precio) + '</span>',
        className: 'map-price-pin' + (sel ? ' active' : ''),
        iconSize: [75, 34], iconAnchor: [37, 17]
      });
      var zoneLabel = (TIPO_LABEL[d.tipo] || '') + ' en ' + d.comuna;
      var mk = L.marker(geo(d), { icon: icon, title: zoneLabel, keyboard: true, alt: zoneLabel }).addTo(markerLayer);
      mk.on('click', function () {
        state.active = d.id;
        renderMapSidebar();
        highlightSidebarCard(d.id);
        scrollSidebarToCard(d.id);
      });
      markers[d.id] = mk;
    });
    setTimeout(function () { leafletMap.invalidateSize(); }, 0);
  }

  function sidebarCardHTML(d) {
    var demoTag = d.demo ? ' <span class="sb-demo">(demo)</span>' : '';
    return '<img class="sb-photo" src="' + IMGS[(d.id - 1) % IMGS.length] + '" alt="' + esc(d.titulo) + '" loading="lazy">'
      + '<div class="sb-body">'
      + '<span class="sb-title">' + esc(d.titulo) + demoTag + '</span>'
      + '<span class="sb-meta">' + d.piezas + ' dorm · ' + esc(d.bano) + ' · ' + d.m2 + ' m²</span>'
      + '<span class="sb-price">' + fmt(d.precio) + ' /mes</span>'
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
        leafletMap.panTo(geo(d), { animate: true });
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
      var el = mk.getElement();
      if (!el) return;
      var pin = el.querySelector('.map-price-pin') || el;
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
    $('exp-v-list').setAttribute('aria-pressed', v === 'list' ? 'true' : 'false');
    $('exp-v-map').setAttribute('aria-pressed', v === 'map' ? 'true' : 'false');
    $('exp-list').hidden = v !== 'list';
    $('exp-map-wrap').hidden = v !== 'map';
    render();
    if (v === 'map') {
      setTimeout(function () {
        ensureMap();
        if (mapReady) {
          leafletMap.invalidateSize();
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
      var countText = state.total + (state.total === 1 ? ' propiedad' : ' propiedades');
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
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'exp-card';
        el.innerHTML = cardHTML(d);
        el.__lofti = d;
        el.addEventListener('click', function (ev) {
          if (ev.target.closest('.exp-fav')) {
            ev.stopPropagation();
            var btn = ev.target.closest('.exp-fav');
            var id = parseInt(btn.dataset.fav, 10);
            toggleFav(id);
            btn.classList.toggle('exp-fav--active');
            return;
          }
          if (window.openProp) window.openProp(this.__lofti);
        });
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

    var preferred = savedView();
    setView(preferred);
    fetchProperties();

    loadLeaflet(function () {});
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
