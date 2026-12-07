(function() {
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

  async function loadConversations() {
    var list = document.getElementById('msg-conv-list');
    if (list && conversations.length === 0) {
      list.innerHTML = '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:70%"></div><div class="skeleton skeleton-line-short"></div></div></div>'
        + '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:50%"></div><div class="skeleton skeleton-line-short"></div></div></div>';
    }
    try {
      var res = await fetch('/api/conversations', { credentials: 'include' });
      if (res.status === 401) { renderConvList(); return; }
      if (!res.ok) { renderConvList(); return; }
      conversations = await res.json();
      renderConvList();
    } catch(e) { renderConvList(); }
  }

  function renderConvList() {
    var list = document.getElementById('msg-conv-list');
    if (!list) return;

    if (conversations.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:40px 16px">'
        + '<h2 class="h3">No tienes mensajes</h2>'
        + '<p>Los mensajes con propietarios y arrendatarios apareceran aqui.</p>'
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

      html += '<button type="button" class="msg-conv-item' + (active ? ' msg-conv-item--active' : '') + '" data-conv-id="' + c.id + '">'
        + '<div class="av" style="flex-shrink:0">' + (senderName ? initials(senderName) : '?') + '</div>'
        + '<div class="msg-conv-info">'
        + '<div class="msg-conv-top">'
        + '<strong>' + (propTitle || 'Conversación') + '</strong>'
        + '<span class="muted">' + date + '</span>'
        + '</div>'
        + '<div class="msg-conv-preview">'
        + '<span class="muted">' + (senderName ? senderName + ': ' : '') + body + '</span>'
        + '</div>'
        + '</div>'
        + '</button>';
    });
    list.innerHTML = html;

    list.querySelectorAll('.msg-conv-item').forEach(function(btn) {
      btn.addEventListener('click', function() {
        openConv(Number(this.dataset.convId));
      });
    });
  }

  async function openConv(convId) {
    activeConvId = convId;
    renderConvList();

    var chat = document.getElementById('msg-chat');
    var empty = document.getElementById('msg-empty');
    var sidebar = document.getElementById('msg-sidebar');
    if (chat) chat.classList.add('msg-chat--open');
    if (empty) empty.hidden = true;
    if (sidebar) sidebar.classList.add('msg-sidebar--hidden');

    var conv = conversations.find(function(c) { return c.id === convId; });
    var info = document.getElementById('msg-chat-info');
    if (info && conv) {
      var title = conv.property ? esc(conv.property.title || conv.property.address || '') : 'Chat';
      info.innerHTML = '<strong>' + title + '</strong>';
    }

    await loadMessages(convId);
  }

  async function loadMessages(convId) {
    var container = document.getElementById('msg-messages');
    if (!container) return;

    try {
      var res = await fetch('/api/conversations/' + convId + '/messages', { credentials: 'include' });
      if (!res.ok) {
        container.innerHTML = '<p class="muted" style="padding:16px">Error al cargar mensajes.</p>';
        return;
      }
      var messages = await res.json();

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
    } catch(e) {
      container.innerHTML = '<p class="muted" style="padding:16px">Error de conexión.</p>';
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
          if (typeof loftiToast === 'function') loftiToast(err.error || 'Error al enviar', 3000);
          return;
        }
        input.value = '';
        await loadMessages(activeConvId);
        await loadConversations();
      } catch(e) {
        if (typeof loftiToast === 'function') loftiToast('Error de conexión', 3000);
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
    try {
      var res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        var data = await res.json();
        myUserId = data.id;
      }
    } catch(e) {}

    await loadConversations();
    setupForm();
    setupBack();
  }

  init();
})();
