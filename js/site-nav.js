(function() {
  var role = window.LOFTI_SESSION ? (window.LOFTI_SESSION.role() || '') : '';
  if (!role) { try { role = localStorage.getItem('lofti-role') || ''; } catch(e) {} }
  var isOwner = role === 'propietario' || role === 'dueño';
  var hasRole = !!role;
  /* En la interfaz se dice inquilino y propietario. §9 */
  var roleWord = isOwner ? 'propietario' : 'inquilino';
  var slug = location.pathname.split('/').pop() || 'index.html';
  var current = slug.indexOf('.') === -1 ? slug + '.html' : slug;
  var container = document.getElementById('site-header');
  if (!container) return;

  var sd = document.createElement('div');
  sd.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  sd.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg">'
    + '<symbol id="ni-home" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></symbol>'
    + '<symbol id="ni-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></symbol>'
    + '<symbol id="ni-heart" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></symbol>'
    + '<symbol id="ni-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></symbol>'
    + '<symbol id="ni-user" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></symbol>'
    + '<symbol id="ni-pub" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><line x1="12" y1="10" x2="12" y2="16"/><line x1="9" y1="13" x2="15" y2="13"/></symbol>'
    + '<symbol id="ni-down" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></symbol>'
    + '<symbol id="ni-group" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></symbol>'
    + '<symbol id="ni-bell" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></symbol>'
    + '<symbol id="ni-list" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></symbol>'
    + '</svg>';
  document.body.insertBefore(sd, document.body.firstChild);

  function ic(id, s) {
    return '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'className') n.className = attrs[k];
      else if (k === 'innerHTML') n.innerHTML = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (kids) kids.forEach(function(c) {
      if (!c) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }

  function doLogout(e) {
    e.preventDefault();
    /* Lista explícita de claves. Nunca un barrido por prefijo: eso borraría
       preferencias que no tienen nada que ver con la sesión. */
    function finish() {
      if (window.LOFTI_GATE) window.LOFTI_GATE.clearDemo();
      location.replace('/puerta.html');
    }
    /* En demostración no hay sesión que cerrar en el servidor, y llamarlo
       sería hacer pasar un código de acceso por autenticación. §9.2 */
    if (window.LOFTI_GATE && window.LOFTI_GATE.isDemo()) { finish(); return; }
    fetch('/api/auth/logout', { method: 'POST' }).catch(function(){}).then(finish);
  }

  // ── Sesión: rol y escenario, no solo una etiqueta de perfil ──
  var session = window.LOFTI_SESSION ? window.LOFTI_SESSION.current() : null;
  var service = window.LOFTI_DEMO_SERVICE;

  function counts() {
    if (!session || !session.role || !service) return { messages: 0, notifications: 0 };
    try {
      return { messages: service.unreadMessageCount(), notifications: service.unreadNotificationCount() };
    } catch (e) {
      /* Sin contador antes que un contador inventado. §8 */
      return { messages: 0, notifications: 0 };
    }
  }
  var unread = counts();

  function badge(n) {
    return n > 0 ? '<span class="nav-count" aria-hidden="true">' + (n > 9 ? '9+' : n) + '</span>' : '';
  }
  function countLabel(base, n) {
    return n > 0 ? base + ', ' + n + (n === 1 ? ' sin leer' : ' sin leer') : base;
  }

  // ── Enlaces principales, según el contexto de la cuenta ──
  var PUBLIC_LINKS = [
    { href: 'vivienda.html', label: 'Buscar vivienda' },
    { href: 'companeros.html', label: 'Arrendar juntos' }
  ];
  var TENANT_LINKS = [
    { href: 'vivienda.html', label: 'Buscar vivienda' },
    { href: 'guardados.html', label: 'Guardados' },
    { href: 'negociacion.html', label: 'Postulaciones' },
    { href: 'companeros.html', label: 'Arrendar juntos' }
  ];
  var OWNER_LINKS = [
    { href: 'dashboard.html', label: 'Mis propiedades' },
    { href: 'negociacion.html', label: 'Interesados' },
    { href: 'contratos.html', label: 'Contratos' },
    { href: 'historial-pagos.html', label: 'Cobros' }
  ];

  var mainLinks = !hasRole ? PUBLIC_LINKS : (isOwner ? OWNER_LINKS : TENANT_LINKS);

  var navLinks = el('div', { className: 'nav-links' });
  mainLinks.forEach(function (lk) {
    var a = el('a', { href: lk.href }, [lk.label]);
    if (lk.href === current) { a.className = 'active'; a.setAttribute('aria-current', 'page'); }
    navLinks.appendChild(a);
  });

  // "Cómo funciona": solo en la navegación pública. En privado vive en Mi cuenta,
  // para no repetir el mismo menú dos veces. §8
  var infoPages = ['como-funciona.html', 'respaldo.html', 'preguntas.html'];
  var isInfoPage = infoPages.indexOf(current) !== -1;
  var infoBtn = null;
  if (!hasRole) {
    var infoDrop = el('div', { className: 'nav-drop' });
    infoBtn = el('button', {
      type: 'button',
      className: 'nav-drop-btn' + (isInfoPage ? ' active' : ''),
      'aria-expanded': 'false',
      innerHTML: 'Cómo funciona ' + ic('ni-down', 14)
    });
    var infoMenu = el('div', { className: 'nav-drop-menu' });
    [
      { href: 'como-funciona.html#arrendar', label: 'Para inquilinos' },
      { href: 'como-funciona.html#publicar', label: 'Para propietarios' },
      { href: 'respaldo.html', label: 'Respaldo y seguridad' },
      { href: 'preguntas.html', label: 'Preguntas frecuentes' }
    ].forEach(function (it) {
      var a = el('a', { href: it.href }, [it.label]);
      var decodedHash = '';
      try { decodedHash = decodeURIComponent(location.hash); } catch (e) { decodedHash = location.hash; }
      if (it.href === current + decodedHash || (it.href === current && !location.hash)) {
        a.className = 'active'; a.setAttribute('aria-current', 'page');
      }
      infoMenu.appendChild(a);
    });
    infoDrop.appendChild(infoBtn);
    infoDrop.appendChild(infoMenu);
    navLinks.appendChild(infoDrop);

    var preciosLink = el('a', { href: 'precios.html' }, ['Precios']);
    if (current === 'precios.html') { preciosLink.className = 'active'; preciosLink.setAttribute('aria-current', 'page'); }
    navLinks.appendChild(preciosLink);
  }

  // ── Acciones de la derecha ──
  var navCta = el('div', { className: 'nav-cta' });
  var accountBtn = null, accountMenu = null;

  // Publicar propiedad es acción de propietario. Un inquilino no la ve. §8
  if (!hasRole || isOwner) {
    navCta.appendChild(el('a', {
      className: 'btn btn-brand btn-sm',
      href: 'publicar.html'
    }, ['Publicar propiedad']));
  }

  if (hasRole) {
    var msgLink = el('a', {
      className: 'nav-icon-link' + (current === 'mensajes.html' ? ' active' : ''),
      href: 'mensajes.html',
      'aria-label': countLabel('Mensajes', unread.messages),
      innerHTML: ic('ni-chat', 20) + badge(unread.messages)
    });
    var notifLink = el('a', {
      className: 'nav-icon-link' + (current === 'notificaciones.html' ? ' active' : ''),
      href: 'notificaciones.html',
      'aria-label': countLabel('Notificaciones', unread.notifications),
      innerHTML: ic('ni-bell', 20) + badge(unread.notifications)
    });
    navCta.appendChild(msgLink);
    navCta.appendChild(notifLink);

    var accountDrop = el('div', { className: 'nav-drop nav-account' });
    accountBtn = el('button', {
      type: 'button',
      className: 'nav-account-btn',
      'aria-expanded': 'false',
      innerHTML: '<span class="nav-av">' + ic('ni-user', 18) + '</span>'
        + '<span class="nav-role-text">Mi cuenta</span>'
        + ic('ni-down', 14)
    });
    accountMenu = el('div', { className: 'nav-drop-menu nav-account-menu' });

    /* Primera entrada: el panel que corresponde al perfil. §8 */
    var accountItems = isOwner ? [
      { href: 'dashboard.html', label: 'Mi panel' },
      { href: 'publicar.html', label: 'Publicar propiedad' },
      { href: 'contratos.html', label: 'Contratos' },
      { href: 'historial-pagos.html', label: 'Cobros y liquidaciones' },
      { href: 'perfil.html', label: 'Mi perfil' },
      { href: 'como-funciona.html', label: 'Cómo funciona' }
    ] : [
      { href: 'dashboard.html', label: 'Mi hogar' },
      { href: 'contratos.html', label: 'Contrato y documentos' },
      { href: 'historial-pagos.html', label: 'Historial de pagos' },
      { href: 'perfil.html', label: 'Mi perfil' },
      { href: 'como-funciona.html', label: 'Cómo funciona' }
    ];
    accountItems.forEach(function (it) {
      var a = el('a', { href: it.href }, [it.label]);
      if (it.href === current) { a.className = 'active'; a.setAttribute('aria-current', 'page'); }
      accountMenu.appendChild(a);
    });
    accountMenu.appendChild(el('div', { className: 'nav-drop-sep' }));
    accountMenu.appendChild(el('p', { className: 'nav-drop-note' },
      ['Estás en la experiencia de demostración como ' + roleWord + '.']));
    accountMenu.appendChild(el('a', { href: 'puerta.html', className: 'nav-exit-link' }, ['Cambiar de experiencia']));
    var logoutDesktop = el('a', { href: '#', className: 'nav-exit-link' }, ['Cerrar sesión']);
    logoutDesktop.addEventListener('click', doLogout);
    accountMenu.appendChild(logoutDesktop);
    accountDrop.appendChild(accountBtn);
    accountDrop.appendChild(accountMenu);
    navCta.appendChild(accountDrop);
  } else {
    navCta.appendChild(el('a', {
      className: 'btn btn-outline-brand btn-sm',
      href: 'registro.html'
    }, ['Ingresar']));
  }

  // ── Botón de menú (móvil) ──
  var menuBtn = el('button', {
    className: 'menu-btn',
    type: 'button',
    id: 'menu',
    'aria-expanded': 'false',
    'aria-controls': 'mnav'
  }, ['Menú']);

  // ── Menú móvil: lo frecuente arriba, lo secundario abajo ──
  var mnav = el('div', { className: 'mnav', id: 'mnav', 'data-open': 'false' });
  function mnavLink(href, label) {
    var attrs = { href: href };
    if (href === current) attrs['aria-current'] = 'page';
    return el('a', attrs, [label]);
  }

  if (hasRole) {
    mainLinks.forEach(function (lk) { mnav.appendChild(mnavLink(lk.href, lk.label)); });
    mnav.appendChild(mnavLink('mensajes.html', countLabel('Mensajes', unread.messages)));
    mnav.appendChild(mnavLink('notificaciones.html', countLabel('Notificaciones', unread.notifications)));

    mnav.appendChild(el('p', { className: 'mnav-group' }, ['Mi cuenta']));
    accountItems.forEach(function (it) { mnav.appendChild(mnavLink(it.href, it.label)); });

    var mnavCta = el('div', { className: 'mnav-cta' });
    mnavCta.appendChild(el('a', { className: 'btn btn-ghost', href: 'puerta.html' }, ['Cambiar de experiencia']));
    var logoutMobile = el('a', { className: 'btn btn-ghost', href: '#' }, ['Cerrar sesión']);
    logoutMobile.addEventListener('click', doLogout);
    mnavCta.appendChild(logoutMobile);
    mnav.appendChild(mnavCta);
  } else {
    PUBLIC_LINKS.forEach(function (lk) { mnav.appendChild(mnavLink(lk.href, lk.label)); });
    mnav.appendChild(mnavLink('publicar.html', 'Publicar propiedad'));
    mnav.appendChild(el('p', { className: 'mnav-group' }, ['Información']));
    mnav.appendChild(mnavLink('como-funciona.html', 'Cómo funciona'));
    mnav.appendChild(mnavLink('respaldo.html', 'Respaldo y seguridad'));
    mnav.appendChild(mnavLink('precios.html', 'Precios'));
    mnav.appendChild(mnavLink('preguntas.html', 'Preguntas frecuentes'));
    var mnavCta2 = el('div', { className: 'mnav-cta' });
    mnavCta2.appendChild(el('a', { className: 'btn btn-outline-brand', href: 'registro.html' }, ['Ingresar']));
    mnav.appendChild(mnavCta2);
  }

  // ── Logo: siempre vuelve al inicio, sin tocar la sesión ──
  var logo = el('a', { className: 'brand', href: 'index.html', 'aria-label': 'Lofti, inicio' });
  /* width/height reservan el espacio exacto y evitan el salto al cargar. */
  logo.appendChild(el('img', { className: 'logo', src: 'img/principal.png', alt: 'Lofti', width: '87', height: '35' }));

  // ── Barra ──
  var navBar = el('nav', { className: 'nav-bar', 'aria-label': 'Principal' }, [logo, navLinks, navCta, menuBtn, mnav]);
  container.appendChild(el('header', { className: 'nav' }, [navBar]));

  // ── Navegación inferior (móvil): acciones frecuentes del perfil ──
  var bottomItems;
  if (hasRole && isOwner) {
    bottomItems = [
      { href: 'dashboard.html', icon: 'ni-home', label: 'Panel' },
      { href: 'publicar.html', icon: 'ni-pub', label: 'Publicar' },
      { href: 'negociacion.html', icon: 'ni-list', label: 'Interesados' },
      { href: 'mensajes.html', icon: 'ni-chat', label: 'Mensajes', count: unread.messages },
      { href: 'perfil.html', icon: 'ni-user', label: 'Cuenta' }
    ];
  } else if (hasRole) {
    bottomItems = [
      { href: 'dashboard.html', icon: 'ni-home', label: 'Mi hogar' },
      { href: 'vivienda.html', icon: 'ni-search', label: 'Buscar' },
      { href: 'guardados.html', icon: 'ni-heart', label: 'Guardados' },
      { href: 'mensajes.html', icon: 'ni-chat', label: 'Mensajes', count: unread.messages },
      { href: 'perfil.html', icon: 'ni-user', label: 'Cuenta' }
    ];
  } else {
    bottomItems = [
      { href: 'index.html', icon: 'ni-home', label: 'Inicio' },
      { href: 'vivienda.html', icon: 'ni-search', label: 'Buscar' },
      { href: 'companeros.html', icon: 'ni-group', label: 'Juntos' },
      { href: 'registro.html', icon: 'ni-user', label: 'Ingresar' }
    ];
  }
  var bnav = el('nav', { className: 'bottom-nav', 'aria-label': 'Navegación rápida' });
  bottomItems.forEach(function (it) {
    var attrs = {
      href: it.href,
      className: it.href === current ? 'bnav-item active' : 'bnav-item',
      innerHTML: ic(it.icon, 22) + badge(it.count || 0) + '<span>' + it.label + '</span>'
    };
    if (it.href === current) attrs['aria-current'] = 'page';
    if (it.count) attrs['aria-label'] = countLabel(it.label, it.count);
    bnav.appendChild(el('a', attrs));
  });
  document.body.appendChild(bnav);

  // ── Event handlers ──
  function setMenu(open) {
    mnav.dataset.open = String(open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', function() { setMenu(mnav.dataset.open !== 'true'); });
  mnav.addEventListener('click', function(e) { if (e.target.closest('a')) setMenu(false); });

  function closeAllDrops() {
    container.querySelectorAll('.nav-drop-btn[aria-expanded="true"], .nav-account-btn[aria-expanded="true"]').forEach(function(b) {
      b.setAttribute('aria-expanded', 'false');
    });
  }

  function setupDrop(btn) {
    var menu = btn.nextElementSibling;
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var wasOpen = btn.getAttribute('aria-expanded') === 'true';
      closeAllDrops();
      if (!wasOpen) {
        btn.setAttribute('aria-expanded', 'true');
        var first = menu.querySelector('a');
        if (first) setTimeout(function() { first.focus(); }, 50);
      }
    });
    btn.addEventListener('keydown', function(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); btn.click(); }
    });
    menu.addEventListener('keydown', function(e) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('a'));
      var idx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); if (idx < items.length - 1) items[idx + 1].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (idx > 0) items[idx - 1].focus(); else btn.focus(); }
      else if (e.key === 'Tab') { closeAllDrops(); }
    });
  }

  if (infoBtn) setupDrop(infoBtn);
  if (accountBtn) setupDrop(accountBtn);

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      if (mnav.dataset.open === 'true') { setMenu(false); menuBtn.focus(); }
      closeAllDrops();
    }
  });
  document.addEventListener('pointerdown', function(e) {
    if (mnav.dataset.open === 'true' && !e.target.closest('#mnav, #menu')) setMenu(false);
    if (!e.target.closest('.nav-drop')) closeAllDrops();
  });
  var wide = matchMedia('(min-width: 1101px)');
  if (wide.addEventListener) wide.addEventListener('change', function() { if (wide.matches) setMenu(false); });

  // ── §29: Centralized footer ──
  var footer = document.querySelector('footer');
  if (footer) {
    footer.innerHTML = '<div class="shell">'
      + '<div class="fgrid">'
      + '<div>'
      + '<a class="brand" href="index.html" aria-label="Lofti, inicio"><img class="logo" src="img/principal.png" alt="Lofti" width="99" height="40"></a>'
      + '<p class="mission">Encontrar hogar debería ser más fácil. Vivir juntos también.</p>'
      + '</div>'
      + '<div><h3 class="label">Plataforma</h3><ul>'
      + '<li><a href="como-funciona.html">Cómo funciona</a></li>'
      + '<li><a href="como-funciona.html#publicar">Para propietarios</a></li>'
      /* Apuntaba a companeros.html con la etiqueta equivocada: esa página es
         Arrendar juntos, no la guía para quien arrienda. */
      + '<li><a href="companeros.html">Arrendar juntos</a></li>'
      + '<li><a href="precios.html">Precios</a></li>'
      + '<li><a href="preguntas.html">Preguntas frecuentes</a></li>'
      + '</ul></div>'
      + '<div><h3 class="label">Legal</h3><ul>'
      + '<li><a href="terminos.html">Términos y condiciones</a></li>'
      + '<li><a href="privacidad.html">Política de privacidad</a></li>'
      + '<li>Pagos y garantía <span class="soon">Próximamente</span></li>'
      + '</ul></div>'
      + '<div><h3 class="label">Contacto</h3><ul>'
      + '<li>soporte@lofti.cl</li>'
      + '<li>WhatsApp +56 9 XXXX XXXX</li>'
      + '<li><a href="https://instagram.com/lofti.cl">Instagram @lofti.cl</a></li>'
      + '</ul></div>'
      + '</div></div>'
      + '<img class="skyline" src="img/hero-city.webp" alt="Santiago de Chile, skyline con cordillera de los Andes" loading="lazy" width="2000" height="667">'
      + '<div class="legal shell"><span>© 2026 Lofti</span><span>Santiago de Chile</span></div>';
  }
})();
