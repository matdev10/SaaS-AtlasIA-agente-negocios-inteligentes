'use strict';

// Construcción y renderizado del DOM. No guarda estado de la conversación.
var css = require('./styles');
var icons = require('./icons');

var DEFAULT_COLOR = '#914cff';

function el(tag, props, children) {
  var node = document.createElement(tag);

  if (props) {
    Object.keys(props).forEach(function (key) {
      if (key === 'className') node.className = props[key];
      else if (key === 'text') node.textContent = props[key];
      else if (key.slice(0, 2) === 'on') {
        node.addEventListener(key.slice(2).toLowerCase(), props[key]);
      } else {
        node.setAttribute(key, props[key]);
      }
    });
  }

  (children || []).forEach(function (child) {
    if (child) node.appendChild(child);
  });

  return node;
}

var PRESENCE = {
  online: { label: 'En línea', color: '#22c55e' },
  busy: { label: 'Ocupado', color: '#ef4444' },
  away: { label: 'Ausente', color: '#f59e0b' },
  offline: { label: 'Desconectado', color: '#6b7280' },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMessage(text) {
  var safe = escapeHtml(text).replace(/\r\n|\r/g, '\n');
  safe = safe.replace(/\*\*((?:(?!\*\*).)+)\*\*/g, '<strong>$1</strong>');
  return safe.replace(/\n/g, '<br>');
}

module.exports = function createUI() {
  var MARKS = icons.MARKS;
  var minimizeMark = icons.minimizeMark;
  var currentLogo = 'atlas';
  var typingRow = null;

  function currentMark() {
    return MARKS[currentLogo] || MARKS.atlas;
  }

  var style = el('style');
  style.textContent = css(DEFAULT_COLOR);

  var root = el('div', { id: 'atlasia-root' });
  var fab = el('button', {
    id: 'atlasia-fab',
    type: 'button',
    'aria-label': 'Abrir chat AtlasIA',
  });
  fab.innerHTML = currentMark();

  var panel = el('section', {
    id: 'atlasia-panel',
    role: 'dialog',
    'aria-label': 'Chat AtlasIA',
    'aria-modal': 'false',
  });

  var head = el('header', { id: 'atlasia-head' });
  var mark = el('div', { id: 'atlasia-mark' });
  mark.innerHTML = currentMark();
  var headCopy = el('div', { id: 'atlasia-head-copy' });
  var title = el('strong', { text: '' });
  var subtitle = el('span');
  var status = el('i', { id: 'atlasia-status' });
  var close = el('button', {
    id: 'atlasia-close',
    type: 'button',
    'aria-label': 'Minimizar chat',
  });
  close.innerHTML = minimizeMark;

  subtitle.appendChild(status);
  subtitle.appendChild(document.createTextNode('Conectando...'));
  headCopy.appendChild(title);
  headCopy.appendChild(subtitle);
  head.appendChild(mark);
  head.appendChild(headCopy);
  head.appendChild(close);

  var messages = el('div', { id: 'atlasia-messages', 'aria-live': 'polite' });

  var form = el('form', { id: 'atlasia-form' });
  var input = el('input', {
    id: 'atlasia-input',
    type: 'text',
    placeholder: 'Escribe tu mensaje...',
    autocomplete: 'off',
    'aria-label': 'Escribe tu mensaje',
    maxlength: '4000',
  });
  var send = el('button', {
    id: 'atlasia-send',
    type: 'submit',
    text: 'Enviar',
  });

  form.appendChild(input);
  form.appendChild(send);

  var leadForm = el('form', { id: 'atlasia-lead', hidden: 'hidden' });
  var leadCopy = el('p', {
    text: 'Dejanos tus datos y seguimos la conversación.',
  });
  var leadName = el('input', {
    type: 'text',
    name: 'name',
    placeholder: 'Nombre',
    autocomplete: 'name',
    'aria-label': 'Nombre',
    maxlength: '120',
    required: 'required',
  });
  var leadEmail = el('input', {
    type: 'email',
    name: 'email',
    placeholder: 'Correo',
    autocomplete: 'email',
    'aria-label': 'Correo',
    maxlength: '200',
  });
  var leadPhone = el('input', {
    type: 'tel',
    name: 'phone',
    placeholder: 'WhatsApp',
    autocomplete: 'tel',
    'aria-label': 'WhatsApp',
    maxlength: '40',
  });
  var leadError = el('p', { id: 'atlasia-lead-error' });
  leadError.hidden = true;
  var leadSubmit = el('button', { type: 'submit', text: 'Continuar' });
  leadForm.appendChild(leadCopy);
  leadForm.appendChild(leadName);
  leadForm.appendChild(leadEmail);
  leadForm.appendChild(leadPhone);
  leadForm.appendChild(leadError);
  leadForm.appendChild(leadSubmit);

  var footer = el('footer', { id: 'atlasia-footer' });
  var footerLeft = el('span');
  footerLeft.appendChild(el('i', { id: 'atlasia-footer-dot' }));
  footerLeft.appendChild(document.createTextNode('Impulsado por Nuvcore'));
  footer.appendChild(footerLeft);
  footer.appendChild(el('span', { text: 'AtlasIA · AI Assistant' }));

  var resizeHandle = el('button', {
    id: 'atlasia-resize',
    type: 'button',
    'aria-label': 'Cambiar tamaño del chat',
  });

  panel.appendChild(head);
  panel.appendChild(messages);
  panel.appendChild(resizeHandle);
  panel.appendChild(leadForm);
  panel.appendChild(form);
  panel.appendChild(footer);

  root.appendChild(style);
  root.appendChild(panel);
  root.appendChild(fab);
  document.body.appendChild(root);

  function setColor(color) {
    style.textContent = css(color);
  }

  function paintFab() {
    fab.innerHTML = currentMark();
  }

  function appendBubble(role, text) {
    var row = el('div', { className: 'atlasia-row ' + role });

    if (role === 'assistant') {
      var avatar = el('div', { className: 'atlasia-avatar' });
      avatar.innerHTML = currentMark();
      row.appendChild(avatar);
    }

    var bubble = el('div', {
      className: 'atlasia-bubble atlasia-' + role,
    });
    bubble.innerHTML = formatMessage(text);
    row.appendChild(bubble);

    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
  }

  function showTyping() {
    hideTyping();
    typingRow = el('div', {
      className: 'atlasia-row assistant',
      'aria-label': 'Escribiendo',
    });
    var avatar = el('div', { className: 'atlasia-avatar' });
    avatar.innerHTML = currentMark();
    var bubble = el('div', {
      className: 'atlasia-bubble atlasia-assistant atlasia-typing',
    });
    bubble.appendChild(el('span', { text: 'escribiendo...' }));
    var dots = el('span', { className: 'atlasia-dots', 'aria-hidden': 'true' });
    dots.appendChild(el('i'));
    dots.appendChild(el('i'));
    dots.appendChild(el('i'));
    bubble.appendChild(dots);
    typingRow.appendChild(avatar);
    typingRow.appendChild(bubble);
    messages.appendChild(typingRow);
    messages.scrollTop = messages.scrollHeight;
  }

  function hideTyping() {
    if (typingRow && typingRow.parentNode) {
      typingRow.parentNode.removeChild(typingRow);
    }
    typingRow = null;
  }

  function paintLogos() {
    var svg = currentMark();
    fab.innerHTML = svg;
    mark.innerHTML = svg;
    var avatars = messages.querySelectorAll('.atlasia-avatar');
    for (var i = 0; i < avatars.length; i++) avatars[i].innerHTML = svg;
  }

  function paintPresence(key) {
    var item = PRESENCE[key] || PRESENCE.online;
    status.style.background = item.color;
    status.style.boxShadow = '0 0 8px ' + item.color;
    subtitle.replaceChildren(status, document.createTextNode(item.label));
  }

  function applyBrand(logo, presence) {
    if (logo === 'headset' || logo === 'atlas' || logo === 'chat') {
      currentLogo = logo;
    }
    paintLogos();
    paintPresence(presence);
  }

  function updateWelcome(text) {
    var bubble = messages.querySelector('.atlasia-bubble.atlasia-assistant');
    if (bubble) bubble.innerHTML = formatMessage(text);
  }

  function showUnavailable() {
    subtitle.replaceChildren(document.createTextNode('No disponible'));
  }

  function showLeadGate(needsLead) {
    leadForm.hidden = !needsLead;
    form.hidden = needsLead;
  }

  function showLeadError(message) {
    leadError.hidden = !message;
    leadError.textContent = message || '';
  }

  return {
    root: root,
    fab: fab,
    panel: panel,
    head: head,
    title: title,
    close: close,
    resizeHandle: resizeHandle,
    form: form,
    input: input,
    send: send,
    leadForm: leadForm,
    leadName: leadName,
    leadEmail: leadEmail,
    leadPhone: leadPhone,
    leadSubmit: leadSubmit,
    setColor: setColor,
    paintFab: paintFab,
    appendBubble: appendBubble,
    showTyping: showTyping,
    hideTyping: hideTyping,
    applyBrand: applyBrand,
    updateWelcome: updateWelcome,
    showUnavailable: showUnavailable,
    showLeadGate: showLeadGate,
    showLeadError: showLeadError,
  };
};

module.exports.DEFAULT_COLOR = DEFAULT_COLOR;
