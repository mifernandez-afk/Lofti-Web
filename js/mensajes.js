(function() {
  var role = localStorage.getItem('lofti-role') || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';
  var myName = isOwner ? 'Carolina' : 'Martin';
  var otherName = isOwner ? 'Martin Soto' : 'Carolina Munoz';
  var otherInitials = isOwner ? 'MS' : 'CM';
  var otherRole = isOwner ? 'Inquilino' : 'Propietaria';

  var CONVERSATIONS = [
    {
      id: 1,
      name: otherName,
      initials: otherInitials,
      role: otherRole,
      property: 'Depto 2D 1B, Santiago Centro',
      lastMsg: 'Perfecto, nos vemos el viernes.',
      lastDate: '2026-11-29',
      unread: 1,
      messages: [
        { from: 'other', text: 'Hola, queria preguntar por el tema del calefont. No esta calentando bien.', time: '2026-11-28 10:30' },
        { from: 'me', text: 'Hola! Si, agenda con el tecnico. Te paso su numero por aca.', time: '2026-11-28 10:45' },
        { from: 'me', text: 'El contacto es Juan Perez, +56 9 5555 1234. Dile que vas de parte de Lofti.', time: '2026-11-28 10:46' },
        { from: 'other', text: 'Genial, muchas gracias! Lo llamo hoy.', time: '2026-11-28 11:00' },
        { from: 'other', text: 'Ya quedo agendado para el viernes a las 10.', time: '2026-11-28 15:20' },
        { from: 'me', text: 'Excelente. Avísame como quedo despues de la visita.', time: '2026-11-28 15:35' },
        { from: 'other', text: 'Perfecto, nos vemos el viernes.', time: '2026-11-29 09:10' }
      ]
    },
    {
      id: 2,
      name: 'Soporte Lofti',
      initials: 'SL',
      role: 'Soporte',
      property: '',
      lastMsg: 'Tu consulta fue resuelta. Cualquier cosa, escríbenos.',
      lastDate: '2026-11-25',
      unread: 0,
      messages: [
        { from: 'me', text: 'Hola, tengo una duda sobre como funciona el reajuste IPC.', time: '2026-11-25 14:00' },
        { from: 'other', text: 'Hola! El reajuste se aplica cada 6 meses segun la variacion del IPC publicada por el INE. Se calcula automaticamente y se te notifica antes de aplicarlo.', time: '2026-11-25 14:15' },
        { from: 'me', text: 'Ah entiendo, gracias por la explicación.', time: '2026-11-25 14:20' },
        { from: 'other', text: 'Tu consulta fue resuelta. Cualquier cosa, escribenos.', time: '2026-11-25 14:22' }
      ]
    }
  ];

  var activeConv = null;

  function formatTime(str) {
    var parts = str.split(' ');
    return parts[1] || '';
  }

  function formatDate(str) {
    if (!str) return '';
    var d = str.split('-');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return parseInt(d[2], 10) + ' ' + months[parseInt(d[1], 10) - 1];
  }

  function renderConvList() {
    var list = document.getElementById('msg-conv-list');
    if (!list) return;
    list.innerHTML = '';
    CONVERSATIONS.forEach(function(c) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'msg-conv-item' + (activeConv && activeConv.id === c.id ? ' msg-conv-item--active' : '');
      el.innerHTML = '<div class="av" style="flex-shrink:0">' + c.initials + '</div>'
        + '<div class="msg-conv-info">'
        + '<div class="msg-conv-top">'
        + '<strong>' + c.name + '</strong>'
        + '<span class="muted">' + formatDate(c.lastDate) + '</span>'
        + '</div>'
        + '<div class="msg-conv-preview">'
        + '<span>' + (c.property ? c.property + ' — ' : '') + '</span>'
        + '<span class="muted">' + c.lastMsg + '</span>'
        + '</div>'
        + (c.unread ? '<span class="msg-badge">' + c.unread + '</span>' : '')
        + '</div>';
      el.addEventListener('click', function() { openConv(c); });
      list.appendChild(el);
    });
  }

  function openConv(conv) {
    activeConv = conv;
    conv.unread = 0;
    renderConvList();

    var chat = document.getElementById('msg-chat');
    var empty = document.getElementById('msg-empty');
    var sidebar = document.getElementById('msg-sidebar');
    if (chat) chat.classList.add('msg-chat--open');
    if (empty) empty.hidden = true;
    if (sidebar) sidebar.classList.add('msg-sidebar--hidden');

    var info = document.getElementById('msg-chat-info');
    if (info) {
      info.innerHTML = '<div class="av" style="flex-shrink:0">' + conv.initials + '</div>'
        + '<div><strong>' + conv.name + '</strong>'
        + '<span class="muted" style="font-size:.8125rem"> · ' + conv.role + '</span></div>';
    }

    renderMessages();
  }

  function renderMessages() {
    var container = document.getElementById('msg-messages');
    if (!container || !activeConv) return;
    var html = '';
    var lastDate = '';
    activeConv.messages.forEach(function(m) {
      var dateStr = m.time.split(' ')[0];
      if (dateStr !== lastDate) {
        lastDate = dateStr;
        html += '<div class="msg-date-sep"><span>' + formatDate(dateStr) + '</span></div>';
      }
      var cls = m.from === 'me' ? 'msg-bubble msg-bubble--me' : 'msg-bubble msg-bubble--other';
      html += '<div class="' + cls + '">'
        + '<p>' + m.text + '</p>'
        + '<span class="msg-time">' + formatTime(m.time) + '</span>'
        + '</div>';
    });
    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
  }

  function setupForm() {
    var form = document.getElementById('msg-form');
    var input = document.getElementById('msg-input');
    if (!form || !input) return;
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text || !activeConv) return;
      var now = new Date();
      var timeStr = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 5);
      activeConv.messages.push({ from: 'me', text: text, time: timeStr });
      activeConv.lastMsg = text;
      activeConv.lastDate = now.toISOString().slice(0, 10);
      input.value = '';
      renderMessages();
      renderConvList();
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

  renderConvList();
  setupForm();
  setupBack();
})();
