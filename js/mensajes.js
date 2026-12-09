(function() {
  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  var activeConvId = null;
  var myUserId = null;
  var conversations = [];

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
        property: prop ? { title: prop.titulo, address: prop.sector } : null,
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

  function renderConvList() {
    var list = document.getElementById('msg-conv-list');
    if (!list) return;

    if (conversations.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:40px 16px">'
        + '<h2 class="h3">Todavía no tienes conversaciones</h2>'
        + '<p>Cuando escribas a un propietario desde una vivienda, el chat aparece aquí.</p>'
        + '<a class="btn btn-brand btn-sm" href="vivienda.html">Buscar vivienda</a>'
        + '</div>';
      return;
    }

    var html = '';
    conversations.forEach(function(c) {
      var active = activeConvId === c.id;
      var last = c.lastMessage;
      var senderName = last ? esc(last.senderName) : '';
      var body = last ? esc(last.body) : '';
      var date = last ? formatDate(last.createdAt) : '';
      var propTitle = c.property ? esc(c.property.title || c.property.address || '') : '';
      var who = c.other ? esc(c.other) : '';

      html += '<button type="button" class="msg-conv-item' + (active ? ' msg-conv-item--active' : '') + '" data-conv-id="' + esc(c.id) + '">'
        + '<div class="av" style="flex-shrink:0">' + (who ? initials(who) : (senderName ? initials(senderName) : '?')) + '</div>'
        + '<div class="msg-conv-info">'
        + '<div class="msg-conv-top">'
        + '<strong>' + (who || propTitle || 'Conversación') + '</strong>'
        + '<span class="muted">' + date + '</span>'
        + '</div>'
        + '<div class="msg-conv-preview">'
        + '<span class="muted">' + (propTitle ? propTitle + ' · ' : '') + body + '</span>'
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
      info.innerHTML = '<strong>' + (conv.other ? esc(conv.other) : 'Chat') + '</strong>'
        + (title ? '<span class="msg-chat-sub">' + title + '</span>' : '');
    }

    await loadMessages(convId);
    if (isDemo) { conversations = demoConversations(); }
    renderConvList();

    var input = document.getElementById('msg-input');
    if (input) input.focus();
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
      var cls = isMe ? 'msg-bubble msg-bubble--me' : 'msg-bubble msg-bubble--other';
      html += '<div class="' + cls + '">'
        + (!isMe ? '<span class="msg-sender">' + esc(m.sender.name) + '</span>' : '')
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

  function setupForm() {
    var form = document.getElementById('msg-form');
    var input = document.getElementById('msg-input');
    if (!form || !input) return;
    form.addEventListener('submit', async function(e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text || !activeConvId) return;

      if (isDemo) {
        var r = SERVICE.sendMessage(activeConvId, text);
        if (!r.ok) {
          if (typeof loftiToast === 'function') loftiToast(r.error, 3000);
          return;
        }
        input.value = '';
        await loadMessages(activeConvId);
        conversations = demoConversations();
        renderConvList();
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
        if (typeof loftiToast === 'function') loftiToast('Sin conexión con el servidor', 3000);
      } finally {
        input.disabled = false;
        input.focus();
      }
    });
  }

  function setupBack() {
    var back = document.getElementById('msg-back');
    if (!back) return;
    back.addEventListener('click', function() {
      var chat = document.getElementById('msg-chat');
      var sidebar = document.getElementById('msg-sidebar');
      if (chat) chat.classList.remove('msg-chat--open');
      if (sidebar) sidebar.classList.remove('msg-sidebar--hidden');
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
