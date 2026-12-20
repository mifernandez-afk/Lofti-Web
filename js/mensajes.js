(function() {
  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  var activeConvId = null;
  var myUserId = null;
  var conversations = [];
  var busqueda = '';
  var enviando = false;

  /* El color de la burbuja propia sale del rol: celeste al inquilino,
     terracota al propietario. Lo pone una clase en el contenedor para no
     repetirlo en cada mensaje. */
  var isOwner = !!(SESSION && SESSION.isOwner && SESSION.isOwner());

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function _csrf() { var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; }

  function formatDate(d) {
    if (!d) return '';
    var dt = new Date(d);
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return dt.getDate() + ' ' + months[dt.getMonth()];
  }

  function formatTime(d) {
    if (!d) return '';
    var dt = new Date(d);
    return dt.toTimeString().slice(0, 5);
  }

  /* Buscar «nunoa» tiene que encontrar «Ñuñoa», y «MUNOZ» a «Muñoz». NFD
     separa la tilde de la letra y el rango la borra; la eñe se trata aparte
     porque en español no es una ene con tilde, pero quien escribe deprisa la
     teclea así. */
  function normalizar(t) {
    return String(t == null ? '' : t).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function initials(name) {
    if (!name) return '?';
    var parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  /* ── Lectura de datos ──────────────────────────────────────────────────
     En demostración todo sale del servicio. El backend real nunca es
     respaldo de una acción de demostración. */

  function demoConversations() {
    return SERVICE.myConversations().map(function (c) {
      var other = SERVICE.counterpart(c);
      var prop = SERVICE.property(c.propertyId);
      var last = SERVICE.lastMessage(c.id);
      return {
        id: c.id,
        /* comuna y dirección viajan aunque no se pinten: el buscador filtra
           por ellas, y separarlas aquí evita partir cadenas más tarde. */
        property: prop ? {
          title: prop.titulo, address: prop.sector,
          comuna: prop.comuna || '', id: prop.id
        } : null,
        other: other ? other.name : 'Lofti',
        unread: SERVICE.unreadFor(c),
        lastMessage: last ? {
          senderName: (SERVICE.user(last.from) || {}).name || '',
          body: last.body,
          createdAt: last.at
        } : null
      };
    });
  }

  function demoMessages(convId) {
    return SERVICE.messagesOf(convId).map(function (m) {
      var u = SERVICE.user(m.from) || {};
      return { id: m.id, senderId: m.from, sender: { name: u.name || '' }, body: m.body, createdAt: m.at };
    });
  }

  async function loadConversations() {
    var list = document.getElementById('msg-conv-list');

    if (isDemo) {
      conversations = demoConversations();
      renderConvList();
      return;
    }

    if (list && conversations.length === 0) {
      list.innerHTML = '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:70%"></div><div class="skeleton skeleton-line-short"></div></div></div>'
        + '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:50%"></div><div class="skeleton skeleton-line-short"></div></div></div>';
    }
    try {
      var res = await fetch('/api/conversations', { credentials: 'include' });
      if (!res.ok) { conversations = []; renderConvList(); return; }
      conversations = await res.json();
      renderConvList();
    } catch(e) { conversations = []; renderConvList(); }
  }

  /* Filtra por persona, propiedad, comuna y dirección. Los campos vienen
     separados del servicio: no se parte ninguna cadena. */
  function filtradas() {
    if (!busqueda) return conversations;
    var q = normalizar(busqueda);
    return conversations.filter(function (c) {
      var p = c.property || {};
      return [c.other, p.title, p.address, p.comuna]
        .some(function (campo) { return normalizar(campo).indexOf(q) > -1; });
    });
  }

  function renderConvList() {
    var list = document.getElementById('msg-conv-list');
    if (!list) return;
    var aviso = document.getElementById('msg-no-results');

    if (conversations.length === 0) {
      if (aviso) aviso.hidden = true;
      list.innerHTML = '<div class="empty-state" style="padding:40px 16px">'
        + '<h2 class="h3">Todavía no tienes conversaciones</h2>'
        + '<p>Cuando escribas a un propietario desde una vivienda, el chat aparece aquí.</p>'
        + '<a class="btn btn-brand btn-sm" href="vivienda.html">Buscar vivienda</a>'
        + '</div>';
      return;
    }

    var visibles = filtradas();
    if (aviso) {
      aviso.hidden = visibles.length > 0;
      if (visibles.length === 0) {
        aviso.textContent = 'Ninguna conversación coincide con «' + busqueda + '».';
      }
    }
    if (visibles.length === 0) { list.innerHTML = ''; return; }

    var html = '';
    visibles.forEach(function(c) {
      var active = activeConvId === c.id;
      var last = c.lastMessage;
      var senderName = last ? esc(last.senderName) : '';
      var body = last ? esc(last.body) : '';
      var date = last ? formatDate(last.createdAt) : '';
      var propTitle = c.property ? esc(c.property.title || c.property.address || '') : '';
      var who = c.other ? esc(c.other) : '';

      /* Tres líneas y no una. Antes la propiedad y el último mensaje se
         pegaban con « · » en el mismo renglón recortado, de modo que de un
         vistazo no se sabía de qué vivienda era el hilo ni qué decía el
         mensaje. Los campos ya venían separados del servicio. */
      html += '<button type="button" class="msg-conv-item' + (active ? ' msg-conv-item--active' : '') + '"'
        + (active ? ' aria-current="true"' : '')
        + ' data-conv-id="' + esc(c.id) + '">'
        + '<div class="av" style="flex-shrink:0">' + (who ? initials(who) : (senderName ? initials(senderName) : '?')) + '</div>'
        + '<div class="msg-conv-info">'
        + '<div class="msg-conv-top">'
        + '<strong>' + (who || propTitle || 'Conversación') + '</strong>'
        + '<span class="msg-conv-date muted">' + date + '</span>'
        + '</div>'
        + (propTitle ? '<span class="msg-conv-prop">' + propTitle + '</span>' : '')
        + '<div class="msg-conv-preview">'
        + '<span class="muted">' + body + '</span>'
        + (c.unread ? '<span class="nav-count msg-conv-count">' + (c.unread > 9 ? '9+' : c.unread) + '</span>' : '')
        + '</div>'
        + '</div>'
        + '</button>';
    });
    list.innerHTML = html;

    list.querySelectorAll('.msg-conv-item').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var raw = this.dataset.convId;
        openConv(isDemo ? raw : Number(raw));
      });
    });
  }

  async function openConv(convId) {
    activeConvId = convId;

    var chat = document.getElementById('msg-chat');
    var empty = document.getElementById('msg-empty');
    var sidebar = document.getElementById('msg-sidebar');
    if (chat) chat.classList.add('msg-chat--open');
    if (empty) empty.hidden = true;
    if (sidebar) sidebar.classList.add('msg-sidebar--hidden');

    if (isDemo) SERVICE.markConversationRead(convId);

    var conv = conversations.find(function(c) { return c.id === convId; });
    var info = document.getElementById('msg-chat-info');
    if (info && conv) {
      var title = conv.property ? esc(conv.property.title || conv.property.address || '') : '';
      /* Persona y propiedad apiladas: un h2 nombra el hilo abierto. */
      info.innerHTML = '<h2 class="msg-chat-title">' + (conv.other ? esc(conv.other) : 'Chat') + '</h2>'
        + (title ? '<span class="msg-chat-sub">' + title + '</span>' : '');
    }
    pintarAccion(conv);

    await loadMessages(convId);
    if (isDemo) { conversations = demoConversations(); }
    renderConvList();

    var input = document.getElementById('msg-input');
    if (input) {
      input.value = borradores[convId] || '';
      crecerCampo(input);
      input.focus();
    }
  }

  /* «Ver solicitud» aparece solo si existe de verdad una postulación de esta
     conversación en la que yo soy parte. Sin eso, la cabecera no lleva
     acción: un enlace que no va a ninguna parte es peor que ninguno. */
  function solicitudDe(conv) {
    if (!isDemo || !conv || !conv.property || typeof SERVICE.myApplications !== 'function') return null;
    var pid = Number(conv.property.id);
    if (!pid) return null;
    return SERVICE.myApplications().filter(function (a) {
      return Number(a.propertyId) === pid;
    })[0] || null;
  }

  function pintarAccion(conv) {
    var host = document.getElementById('msg-chat-action');
    if (!host) return;
    var sol = solicitudDe(conv);
    host.innerHTML = sol
      ? '<a class="msg-chat-action-link" href="negociacion.html?caso=' + encodeURIComponent(sol.id) + '">'
        + 'Ver solicitud</a>'
      : '';
  }

  function renderMessages(container, messages) {
    var html = '';
    var lastDate = '';
    messages.forEach(function(m) {
      var dateStr = new Date(m.createdAt).toISOString().slice(0, 10);
      if (dateStr !== lastDate) {
        lastDate = dateStr;
        html += '<div class="msg-date-sep"><span>' + formatDate(m.createdAt) + '</span></div>';
      }
      var isMe = m.senderId === myUserId;
      var cls = isMe
        ? 'msg-bubble msg-bubble--me msg-bubble--' + (isOwner ? 'propietario' : 'inquilino')
        : 'msg-bubble msg-bubble--other';
      /* En un hilo de dos, el nombre de quien escribe sobraba encima de cada
         mensaje recibido: el lado y el encabezado ya lo dicen. Queda para
         lectores de pantalla, que no ven el lado. */
      html += '<div class="' + cls + '">'
        + '<span class="vh">' + (isMe ? 'Tú' : esc(m.sender.name)) + ':</span>'
        + '<p>' + esc(m.body) + '</p>'
        + '<span class="msg-time">' + formatTime(m.createdAt) + '</span>'
        + '</div>';
    });
    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
  }

  async function loadMessages(convId) {
    var container = document.getElementById('msg-messages');
    if (!container) return;

    if (isDemo) { renderMessages(container, demoMessages(convId)); return; }

    try {
      var res = await fetch('/api/conversations/' + convId + '/messages', { credentials: 'include' });
      if (!res.ok) {
        container.innerHTML = '<p class="muted" style="padding:16px">No pudimos cargar los mensajes.</p>';
        return;
      }
      renderMessages(container, await res.json());
    } catch(e) {
      container.innerHTML = '<p class="muted" style="padding:16px">Sin conexión con el servidor.</p>';
    }
  }

  /* Un borrador por conversación: si el envío falla, o si cambias de hilo a
     media frase, el texto sigue ahí cuando vuelves. */
  var borradores = {};

  function crecerCampo(ta) {
    ta.style.height = 'auto';
    /* Con box-sizing: border-box el alto incluye los bordes, y sin sumarlos
       quedaba una barra de desplazamiento permanente en un campo vacío. */
    var cs = window.getComputedStyle(ta);
    var bordes = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    /* Cuatro líneas de tope: a partir de ahí desplaza el propio campo y no
       se come el historial. */
    var alto = Math.min(ta.scrollHeight + bordes, 112);
    ta.style.height = alto + 'px';
    ta.style.overflowY = ta.scrollHeight + bordes > 112 ? 'auto' : 'hidden';
  }

  function setupForm() {
    var form = document.getElementById('msg-form');
    var input = document.getElementById('msg-input');
    var boton = document.getElementById('msg-send');
    if (!form || !input) return;

    /* Al cargar: el campo nace con el alto de una línea exacta y sin barra
       de desplazamiento propia. */
    crecerCampo(input);

    input.addEventListener('input', function () {
      crecerCampo(input);
      if (activeConvId) borradores[activeConvId] = input.value;
    });

    /* Enter envía, Shift+Enter hace salto de línea. En un teclado táctil el
       Enter escribe el salto y se envía con el botón, así que solo se
       intercepta cuando no hay modificador y el puntero es fino. */
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      if (!window.matchMedia('(pointer: fine)').matches) return;
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
    });

    form.addEventListener('submit', async function(e) {
      e.preventDefault();
      var text = input.value.trim();
      /* Nada vacío y nada por duplicado: sin el cerrojo, dos Enter seguidos
         mandaban el mismo mensaje dos veces. */
      if (!text || !activeConvId || enviando) return;
      enviando = true;
      if (boton) boton.disabled = true;

      if (isDemo) {
        var r = SERVICE.sendMessage(activeConvId, text);
        if (!r.ok) {
          /* El texto se queda en el campo: reintentar no obliga a escribirlo
             otra vez. */
          if (typeof loftiToast === 'function') loftiToast(r.error + ' Vuelve a intentarlo.', 4000);
          enviando = false;
          if (boton) boton.disabled = false;
          return;
        }
        input.value = '';
        delete borradores[activeConvId];
        crecerCampo(input);
        await loadMessages(activeConvId);
        conversations = demoConversations();
        renderConvList();
        enviando = false;
        if (boton) boton.disabled = false;
        input.focus();
        return;
      }

      input.disabled = true;
      try {
        var res = await fetch('/api/conversations/' + activeConvId + '/messages', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': _csrf() },
          body: JSON.stringify({ body: text })
        });
        if (!res.ok) {
          var err = await res.json().catch(function() { return {}; });
          if (typeof loftiToast === 'function') loftiToast(err.error || 'No pudimos enviar el mensaje', 3000);
          return;
        }
        input.value = '';
        await loadMessages(activeConvId);
        await loadConversations();
      } catch(e) {
        if (typeof loftiToast === 'function') loftiToast('Sin conexión con el servidor. El texto sigue aquí.', 4000);
      } finally {
        input.disabled = false;
        enviando = false;
        if (boton) boton.disabled = false;
        input.focus();
      }
    });
  }

  function setupBuscador() {
    var campo = document.getElementById('msg-search');
    if (!campo) return;
    campo.addEventListener('input', function () {
      busqueda = campo.value.trim();
      renderConvList();
    });
    /* La equis del type=search dispara «search», no «input», en algunos
       navegadores: sin esto, limpiar dejaba la lista filtrada. */
    campo.addEventListener('search', function () {
      busqueda = campo.value.trim();
      renderConvList();
    });
  }

  function setupBack() {
    var back = document.getElementById('msg-back');
    if (!back) return;
    back.addEventListener('click', function() {
      var chat = document.getElementById('msg-chat');
      var sidebar = document.getElementById('msg-sidebar');
      var lista = document.getElementById('msg-conv-list');
      /* Volver no reinicia nada: la lista conserva su posición, el filtro
         sigue escrito y el foco cae en la conversación de la que vienes. */
      var pos = lista ? lista.scrollTop : 0;
      if (chat) chat.classList.remove('msg-chat--open');
      if (sidebar) sidebar.classList.remove('msg-sidebar--hidden');
      if (lista) {
        lista.scrollTop = pos;
        var abierta = lista.querySelector('.msg-conv-item--active');
        if (abierta) abierta.focus({ preventScroll: true });
      }
    });
  }

  async function init() {
    if (isDemo) {
      myUserId = SESSION.userId();
    } else {
      try {
        var res = await fetch('/api/auth/me', { credentials: 'include' });
        if (res.ok) myUserId = (await res.json()).id;
      } catch(e) {}
    }

    await loadConversations();
    setupForm();
    setupBuscador();
    setupBack();

    /* Llegar desde una vivienda con ?conv=... abre ese chat directamente. */
    var wanted = new URLSearchParams(location.search).get('conv');
    var target = null;
    if (wanted && conversations.some(function (c) { return String(c.id) === wanted; })) {
      target = isDemo ? wanted : Number(wanted);
    } else if (conversations.length && window.matchMedia('(min-width: 861px)').matches) {
      /* En escritorio hay espacio para las dos columnas: abrir la primera
         conversación evita una mitad vacía al entrar. */
      target = conversations[0].id;
    }
    if (target !== null) openConv(target);
  }

  init();
})();
