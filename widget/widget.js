/* AtlasIA widget — archivo generado desde widget/src/. No editar a mano.
   Recompilar con: node widget/build.js */
(function () {
'use strict';

var modules = {
'./index': function (module, exports, require) {
// Punto de entrada: lee los atributos del <script>, mantiene el estado,
// persiste en localStorage y conecta los eventos con la UI y la API.
var createApi = require('./api');
var createUI = require('./ui');

var current = document.currentScript;
if (!current || document.getElementById('atlasia-root')) return;

var widgetId = current.getAttribute('data-atlasia-widget');
var apiBase = (current.getAttribute('data-atlasia-api') || '').replace(
  /\/$/,
  '',
);
var welcomeOverride = (
  current.getAttribute('data-atlasia-welcome') || ''
).trim();
var previewMode = current.getAttribute('data-atlasia-preview') === 'true';
var liveWelcome = welcomeOverride;

if (!widgetId || !apiBase) {
  console.error('[AtlasIA] Faltan los atributos del widget o la API.');
  return;
}

var state = {
  open: false,
  busy: false,
  movable: false,
  conversationId: null,
  config: null,
  transcript: [],
  requireLeadForm: false,
  lead: null,
};

var api = createApi(apiBase, widgetId);
var ui = createUI();
var root = ui.root;
var fab = ui.fab;
var panel = ui.panel;
var head = ui.head;
var title = ui.title;
var close = ui.close;
var resizeHandle = ui.resizeHandle;
var form = ui.form;
var input = ui.input;
var send = ui.send;
var leadForm = ui.leadForm;
var leadName = ui.leadName;
var leadEmail = ui.leadEmail;
var leadPhone = ui.leadPhone;
var leadSubmit = ui.leadSubmit;

var historyKey = 'atlasia-chat:' + widgetId;
var leadKey = 'atlasia-lead:' + widgetId;

function readLead() {
  if (previewMode) return null;
  try {
    var raw = localStorage.getItem(leadKey);
    if (!raw) return null;
    var data = JSON.parse(raw);
    if (!data || typeof data.name !== 'string' || !data.name.trim())
      return null;
    if (!data.email && !data.phone) return null;
    return {
      id: typeof data.id === 'string' ? data.id : '',
      name: data.name.trim(),
      email: typeof data.email === 'string' ? data.email : '',
      phone: typeof data.phone === 'string' ? data.phone : '',
      synced: data.synced === true,
    };
  } catch (error) {
    return null;
  }
}

function writeLead(lead) {
  if (previewMode) return;
  try {
    localStorage.setItem(leadKey, JSON.stringify(lead));
  } catch (error) {}
}

function applyLeadGate() {
  var needsLead = state.requireLeadForm && !state.lead;
  ui.showLeadGate(needsLead);
}

function readHistory() {
  if (previewMode) return null;
  try {
    var raw = localStorage.getItem(historyKey);
    if (!raw) return null;
    var data = JSON.parse(raw);
    if (!data || !Array.isArray(data.messages)) return null;
    var saved = data.messages
      .filter(function (item) {
        return (
          item &&
          (item.role === 'visitor' || item.role === 'assistant') &&
          typeof item.text === 'string' &&
          item.text
        );
      })
      .slice(-40);
    if (!saved.length) return null;
    var conversationId = data.conversationId;
    var validId =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return {
      conversationId: validId.test(conversationId || '')
        ? conversationId
        : null,
      messages: saved,
    };
  } catch (error) {
    return null;
  }
}

function writeHistory() {
  if (previewMode) return;
  var payload = JSON.stringify({
    conversationId: state.conversationId,
    messages: state.transcript.slice(-40),
  });
  try {
    localStorage.setItem(historyKey, payload);
  } catch (error) {
    if (state.transcript.length < 2) return;
    state.transcript = state.transcript.slice(-20);
    try {
      localStorage.setItem(
        historyKey,
        JSON.stringify({
          conversationId: state.conversationId,
          messages: state.transcript,
        }),
      );
    } catch (retryError) {}
  }
}

function addBubble(role, text, persist) {
  ui.appendBubble(role, text);

  if (persist !== false) {
    state.transcript.push({
      role: role,
      text: String(text || ''),
    });
    if (state.transcript.length > 40) {
      state.transcript = state.transcript.slice(-40);
    }
    writeHistory();
  }
}

function applyLiveWelcome(text) {
  var next = String(text || '')
    .trim()
    .slice(0, 500);
  if (!next) return;
  liveWelcome = next;
  ui.updateWelcome(next);
}

if (previewMode) {
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data) return;
    if (data.type === 'atlasia-set-welcome') applyLiveWelcome(data.welcome);
    if (data.type === 'atlasia-set-brand') ui.applyBrand(data.logo, data.status);
  });
}

function isTouchDevice() {
  return (
    window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
  );
}

function setOpen(open) {
  state.open = open;
  panel.classList.toggle('open', open);
  fab.setAttribute(
    'aria-label',
    open ? 'Cerrar chat AtlasIA' : 'Abrir chat AtlasIA',
  );
  ui.paintFab();

  if (open) {
    applySavedSize();
    applySavedPosition();
    if (!isTouchDevice()) input.focus();
  }
}

fab.addEventListener('click', function () {
  setOpen(!state.open);
});

if (current.getAttribute('data-atlasia-open') === 'true') {
  setOpen(true);
}

close.addEventListener('click', function () {
  setOpen(false);
});

var positionKey = 'atlasia-panel-pos:' + widgetId;
var drag = null;

function readSavedPosition() {
  try {
    var raw = localStorage.getItem(positionKey);
    if (!raw) return null;
    var pos = JSON.parse(raw);
    if (!pos || typeof pos.left !== 'number' || typeof pos.top !== 'number') {
      return null;
    }
    return pos;
  } catch (error) {
    return null;
  }
}

function clampPanel(left, top) {
  var width = panel.offsetWidth;
  var margin = 8;
  var maxLeft = Math.max(margin, window.innerWidth - width - margin);
  var maxTop = Math.max(margin, window.innerHeight - 64);

  return {
    left: Math.round(Math.min(Math.max(margin, left), maxLeft)),
    top: Math.round(Math.min(Math.max(margin, top), maxTop)),
  };
}

function placePanel(left, top, persist) {
  if (!panel.offsetWidth) return;
  var next = clampPanel(left, top);
  panel.style.left = next.left + 'px';
  panel.style.top = next.top + 'px';
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
  panel.style.transform = 'none';
  panel.setAttribute('data-dragged', 'true');

  if (!persist) return;

  try {
    localStorage.setItem(positionKey, JSON.stringify(next));
  } catch (error) {}
}

function applySavedPosition() {
  if (!state.movable || drag || !state.open || !panel.offsetWidth) return;
  var saved = readSavedPosition();
  if (!saved) return;
  placePanel(saved.left, saved.top, false);
}

function endDrag(event) {
  if (!drag) return;
  drag = null;
  panel.removeAttribute('data-dragging');

  if (
    event &&
    head.hasPointerCapture &&
    head.hasPointerCapture(event.pointerId)
  ) {
    head.releasePointerCapture(event.pointerId);
  }

  var rect = panel.getBoundingClientRect();
  placePanel(rect.left, rect.top, true);
}

function readSide(value) {
  return value === 'bottom-left' ||
    value === 'bottom-center' ||
    value === 'bottom-right'
    ? value
    : null;
}

function applyAnchor() {
  var config = state.config || {};
  var button =
    readSide(config.buttonPosition) ||
    readSide(config.position) ||
    'bottom-right';
  var side = readSide(config.position) || button;
  var anchor = button + '|' + side;
  var previous = null;

  try {
    previous = localStorage.getItem('atlasia-panel-anchor:' + widgetId);
  } catch (error) {}

  if (previous && previous !== anchor) {
    try {
      localStorage.removeItem(positionKey);
    } catch (error) {}
    panel.removeAttribute('data-dragged');
  }

  try {
    localStorage.setItem('atlasia-panel-anchor:' + widgetId, anchor);
  } catch (error) {}

  root.setAttribute('data-button', button);
  root.setAttribute('data-panel', side);
  if (panel.getAttribute('data-dragged') === 'true') return;

  panel.style.left = '';
  panel.style.top = '';
  panel.style.right = '';
  panel.style.bottom = '';
  panel.style.transform = '';
  fab.style.left = '';
  fab.style.right = '';
  fab.style.bottom = '';
  fab.style.transform = '';
}

function setMovable(enabled) {
  state.movable = !!enabled;
  if (state.movable) {
    panel.setAttribute('data-movable', 'true');
    applySavedPosition();
    return;
  }

  panel.removeAttribute('data-movable');
  panel.removeAttribute('data-dragging');
  drag = null;
  if (panel.getAttribute('data-dragged') !== 'true') {
    applyAnchor();
    return;
  }

  panel.removeAttribute('data-dragged');
  panel.style.left = '';
  panel.style.top = '';
  panel.style.right = '';
  panel.style.bottom = '';
  panel.style.transform = '';
  applyAnchor();
}

head.addEventListener('pointerdown', function (event) {
  if (!state.movable) return;
  if (event.button !== 0) return;
  if (event.target.closest && event.target.closest('button')) return;

  var rect = panel.getBoundingClientRect();
  drag = {
    dx: event.clientX - rect.left,
    dy: event.clientY - rect.top,
  };
  placePanel(rect.left, rect.top, false);
  panel.setAttribute('data-dragging', 'true');
  try {
    head.setPointerCapture(event.pointerId);
  } catch (error) {}
  event.preventDefault();
});

head.addEventListener('pointermove', function (event) {
  if (!drag) return;
  placePanel(event.clientX - drag.dx, event.clientY - drag.dy, false);
});

head.addEventListener('pointerup', endDrag);
head.addEventListener('pointercancel', endDrag);

window.addEventListener('resize', function () {
  if (panel.getAttribute('data-dragged') !== 'true' || !panel.offsetWidth)
    return;
  var rect = panel.getBoundingClientRect();
  placePanel(rect.left, rect.top, true);
});

var sizeKey = 'atlasia-panel-size:' + widgetId;
var sizeOrder = ['sm', 'md', 'lg'];
var sizeLabel = { sm: 'Chico', md: 'Mediano', lg: 'Grande' };

function configuredSize() {
  var size = state.config && state.config.size;
  return size === 'sm' || size === 'md' ? size : 'lg';
}

// El redimensionado del visitante solo vale mientras el panel no cambie el
// tamaño configurado. En la vista previa siempre se usa el configurado.
function readSavedSize() {
  if (previewMode || !state.config) return null;
  try {
    var raw = localStorage.getItem(sizeKey);
    if (!raw) return null;
    var saved = null;
    try {
      saved = JSON.parse(raw);
    } catch (error) {}
    if (
      saved &&
      saved.base === configuredSize() &&
      (saved.size === 'sm' || saved.size === 'md' || saved.size === 'lg')
    ) {
      return saved.size;
    }
    localStorage.removeItem(sizeKey);
  } catch (error) {}
  return null;
}

function applyWidgetSize(size, persist) {
  if (size !== 'sm' && size !== 'md') size = 'lg';
  panel.style.width = '';
  panel.style.height = '';
  panel.removeAttribute('data-resized');
  panel.setAttribute('data-size', size);
  resizeHandle.setAttribute(
    'aria-label',
    'Tamaño ' + sizeLabel[size] + '. Cambiar tamaño',
  );
  resizeHandle.title = sizeLabel[size];
  if (!persist || previewMode || !state.config) return;

  try {
    localStorage.setItem(
      sizeKey,
      JSON.stringify({ size: size, base: configuredSize() }),
    );
  } catch (error) {}
}

function applySavedSize() {
  var saved = readSavedSize();
  if (!saved) return;
  applyWidgetSize(saved, false);
}

resizeHandle.addEventListener('click', function (event) {
  event.preventDefault();
  event.stopPropagation();
  var current = panel.getAttribute('data-size');
  var index = sizeOrder.indexOf(current);
  if (index < 0) index = 2;
  applyWidgetSize(sizeOrder[(index + 1) % sizeOrder.length], true);
});

form.addEventListener('submit', function (event) {
  event.preventDefault();
  sendMessage(input.value);
});

leadForm.addEventListener('submit', function (event) {
  event.preventDefault();
  if (state.busy) return;

  var name = leadName.value.trim();
  var email = leadEmail.value.trim();
  var phone = leadPhone.value.trim();
  var digits = phone.replace(/\D/g, '');

  if (!name) {
    ui.showLeadError('El nombre es obligatorio.');
    leadName.focus();
    return;
  }

  if (!email && !phone) {
    ui.showLeadError('Indicá un correo o un WhatsApp.');
    leadEmail.focus();
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    ui.showLeadError('El correo no es válido.');
    leadEmail.focus();
    return;
  }

  if (phone && digits.length < 6) {
    ui.showLeadError('El WhatsApp es demasiado corto.');
    leadPhone.focus();
    return;
  }

  ui.showLeadError('');

  if (previewMode) {
    // Vista previa: simula el paso sin guardar un lead real en la base.
    state.lead = {
      id: '',
      name: name,
      email: email,
      phone: phone,
      synced: true,
    };
    applyLeadGate();
    if (state.open && !isTouchDevice()) input.focus();
    return;
  }

  state.busy = true;
  leadSubmit.disabled = true;

  var payload = { name: name };
  if (email) payload.email = email;
  if (phone) payload.phone = phone;
  if (state.conversationId) payload.conversationId = state.conversationId;

  api
    .createLead(payload)
    .then(function (data) {
      state.lead = {
        id: data && data.id ? data.id : '',
        name: name,
        email: email,
        phone: phone,
        synced: false,
      };
      writeLead(state.lead);
      applyLeadGate();
      if (state.open && !isTouchDevice()) input.focus();
    })
    .catch(function (error) {
      console.error('[AtlasIA] Error al guardar el contacto:', error);
      ui.showLeadError('No pude guardar tus datos. Intentá de nuevo.');
    })
    .finally(function () {
      state.busy = false;
      leadSubmit.disabled = false;
    });
});

function syncLead(text) {
  if (previewMode || !state.lead || !state.lead.id || state.lead.synced)
    return;
  var body = { notes: String(text || '').slice(0, 2000) };
  if (state.conversationId) body.conversationId = state.conversationId;
  state.lead.synced = true;
  writeLead(state.lead);
  api.updateLead(state.lead.id, body).catch(function () {
    state.lead.synced = false;
    writeLead(state.lead);
  });
}

function sendMessage(text) {
  text = String(text || '').trim();

  if (!text || state.busy) return;

  state.busy = true;
  send.disabled = true;
  input.disabled = true;
  addBubble('visitor', text);
  input.value = '';
  ui.showTyping();

  var payload = { message: text };

  if (state.conversationId) {
    payload.conversationId = state.conversationId;
  }

  if (state.lead && state.lead.name) {
    payload.visitorName = state.lead.name;
    payload.visitorContact =
      state.lead.email || state.lead.phone || undefined;
  }

  api
    .sendChat(payload)
    .then(function (data) {
      ui.hideTyping();
      if (data.conversationId) {
        state.conversationId = data.conversationId;
        writeHistory();
      }

      syncLead(text);

      // Mantiene el contrato de respuesta utilizado por el widget actual.
      var list = Array.isArray(data.messages) ? data.messages : [];
      var last = list.length ? list[list.length - 1] : null;

      if (last && last.role === 'ASSISTANT' && last.content) {
        addBubble('assistant', last.content);
      } else if (data.reply || data.response || data.answer) {
        addBubble('assistant', data.reply || data.response || data.answer);
      } else {
        throw new Error(
          'La respuesta de la API no contiene un mensaje reconocible.',
        );
      }
    })
    .catch(function (error) {
      ui.hideTyping();
      if (error.status === 400 && state.requireLeadForm) {
        state.lead = null;
        applyLeadGate();
      }
      console.error('[AtlasIA] Error de chat:', error);
      addBubble(
        'assistant',
        'No pude obtener una respuesta en este momento. Intenta nuevamente en unos segundos.',
      );
    })
    .finally(function () {
      ui.hideTyping();
      state.busy = false;
      send.disabled = false;
      input.disabled = false;

      if (state.open && !isTouchDevice()) input.focus();
    });
}

api
  .getConfig()
  .then(function (config) {
    state.config = config;

    var color = /^#[0-9a-f]{6}$/i.test(config.primaryColor || '')
      ? config.primaryColor
      : createUI.DEFAULT_COLOR;

    ui.setColor(color);
    title.textContent =
      (config.agent && config.agent.company && config.agent.company.name) ||
      (config.agent && config.agent.name) ||
      'Atlas IA';

    ui.applyBrand(config.logo, config.presence);
    state.requireLeadForm = config.requireLeadForm === true;
    state.lead = readLead();
    applyLeadGate();

    if (previewMode) {
      window.parent.postMessage({ type: 'atlasia-ready' }, '*');
    }

    var welcome =
      liveWelcome ||
      config.welcomeMessage ||
      '¡Hola! ¿En qué te puedo ayudar?';

    var saved = readHistory();
    if (saved) {
      state.conversationId = saved.conversationId;
      saved.messages.forEach(function (item) {
        addBubble(item.role, item.text, false);
      });
      state.transcript = saved.messages.slice();
    } else {
      addBubble('assistant', welcome);
    }

    applyWidgetSize(readSavedSize() || configuredSize(), false);
    setMovable(config.movable !== false);
    applyAnchor();
  })
  .catch(function (error) {
    console.error('[AtlasIA] No se pudo cargar la configuración:', error);
    ui.showUnavailable();
    if (previewMode) {
      window.parent.postMessage({ type: 'atlasia-ready' }, '*');
    }
    addBubble(
      'assistant',
      'No pude cargar la configuración del asistente. Intenta recargar la página.',
      false,
    );
  });
},

'./api': function (module, exports, require) {
// Comunicación HTTP con los endpoints públicos del widget.
module.exports = function createApi(apiBase, widgetId) {
  var base = apiBase + '/public/widgets/' + encodeURIComponent(widgetId);

  function jsonRequest(method, body) {
    return {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    };
  }

  // Si la respuesta no es 2xx, rechaza con un Error que expone `status`.
  function readJson(res) {
    if (!res.ok) {
      return res.text().then(function () {
        var error = new Error('HTTP ' + res.status);
        error.status = res.status;
        throw error;
      });
    }
    return res.json();
  }

  return {
    getConfig: function () {
      return fetch(base).then(function (res) {
        if (!res.ok) {
          throw new Error('Widget no disponible: HTTP ' + res.status);
        }
        return res.json();
      });
    },

    createLead: function (payload) {
      return fetch(base + '/leads', jsonRequest('POST', payload)).then(readJson);
    },

    // Solo rechaza ante fallos de red; el estado HTTP se ignora.
    updateLead: function (leadId, body) {
      return fetch(
        base + '/leads/' + encodeURIComponent(leadId),
        jsonRequest('PATCH', body),
      );
    },

    sendChat: function (payload) {
      return fetch(base + '/chat', jsonRequest('POST', payload)).then(readJson);
    },
  };
};
},

'./ui': function (module, exports, require) {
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
},

'./styles': function (module, exports, require) {
"use strict";

// Todo el CSS del widget: estilo minimalista dark/glass en tonos neutros.
module.exports = function css() {
  return `
      #atlasia-root {
        all: initial;
        font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
        color-scheme: dark;
      }

      #atlasia-root * { box-sizing: border-box; }

      #atlasia-root button,
      #atlasia-root input { font: inherit; }

        #atlasia-fab {
        position: fixed;
        z-index: 2147483001;
        right: 28px;
        bottom: 24px;
        width: 52px;
        height: 52px;
        display: grid;
        place-items: center;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 9999px;
        color: #f4f4f5;
        background: rgba(18, 18, 22, 0.85);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
        cursor: pointer;
        transition: transform .2s, border-color .2s, background-color .2s;
      }


    #atlasia-fab:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 255, 255, 0.35);
      background: rgba(28, 28, 34, 0.95);
    }


      #atlasia-root[data-button="bottom-left"] #atlasia-fab {
        left: 24px;
        right: auto;
        bottom: 24px;
        transform: none;
      }

      #atlasia-root[data-button="bottom-center"] #atlasia-fab {
        left: 50%;
        right: auto;
        bottom: 24px;
        transform: translateX(-50%);
      }

      #atlasia-root[data-button="bottom-center"] #atlasia-fab:hover {
        transform: translateX(-50%) translateY(-3px);
      }

      #atlasia-root[data-button="bottom-right"] #atlasia-fab {
        left: auto;
        right: 24px;
        bottom: 24px;
        transform: none;
      }

      /* Ventana: su lado lo define "position". En escritorio se abre al costado
         del botón (24px de margen + botón de 44px + 12px de aire = 80px),
         alineada abajo con él. Centrada se abre por encima. */
      #atlasia-root[data-panel="bottom-left"] #atlasia-panel {
        left: 80px;
        right: auto;
        bottom: 24px;
        transform: none;
      }

      #atlasia-root[data-panel="bottom-center"] #atlasia-panel {
        left: 50%;
        right: auto;
        bottom: 92px;
        max-height: calc(100dvh - 116px);
        transform: translateX(-50%);
      }

      #atlasia-root[data-panel="bottom-right"] #atlasia-panel {
        left: auto;
        right: 80px;
        bottom: 24px;
        transform: none;
      }

      #atlasia-fab svg { width: 26px; height: 26px; }

      #atlasia-panel {
        position: fixed;
        z-index: 2147483000;
        right: 80px;
        bottom: 24px;
        width: min(400px, calc(100vw - 96px));
        max-width: calc(100vw - 96px);
        height: min(650px, calc(100dvh - 48px));
        display: none;
        flex-direction: column;
        overflow: hidden;
        color: #f4f4f5;
        background: rgba(14, 14, 18, 0.88);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 10px;
        box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
      }

      #atlasia-panel.open { display: flex; }

      #atlasia-head {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px;
        background: rgba(255, 255, 255, 0);
        /*border-bottom: 1px solid rgba(255,255,255,.08);*/
      }

      #atlasia-panel[data-movable="true"] #atlasia-head {
        cursor: grab;
        touch-action: none;
        user-select: none;
      }

      #atlasia-panel[data-dragging="true"] #atlasia-head {
        cursor: grabbing;
      }

      #atlasia-resize {
        position: relative;
        align-self: flex-end;
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        margin: 0 12px 0 0;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
        touch-action: manipulation;
      }

      #atlasia-resize::before {
        content: "";
        position: absolute;
        top: 4px;
        right: 4px;
        width: 9px;
        height: 9px;
        border-top: 2px solid rgba(255,255,255,.5);
        border-right: 2px solid rgba(255,255,255,.5);
        border-radius: 0 3px 0 0;
      }

          #atlasia-mark {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      flex-shrink: 0;
      color: #f4f4f5;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 50%;
    }


      #atlasia-mark svg { width: 20px; height: 20px; }

      #atlasia-head-copy { min-width: 0; flex: 1; }

      #atlasia-head strong {
        display: block;
        font-size: 14px;
        font-weight: 700;
      }

      #atlasia-head span {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: 3px;
        color: #a1a1aa;
        font-size: 11px;
      }

      #atlasia-status {
        width: 7px;
        height: 7px;
        flex-shrink: 0;
        background: #55e5a0;
        border-radius: 50%;
        box-shadow: 0 0 8px rgba(85,229,160,.4);
      }

      #atlasia-close {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        flex-shrink: 0;
        color: #d4d4d8;
        background: transparent;
        border: 0;
        border-radius: 10px;
        cursor: pointer;
      }

      #atlasia-close svg { width: 18px; height: 18px; display: block; }

      #atlasia-close:hover { background: rgba(255,255,255,.08); }

      #atlasia-intro { padding: 17px 18px 10px; }

      #atlasia-eyebrow {
        display: flex;
        align-items: center;
        gap: 6px;
        color: #a1a1aa;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 1.5px;
      }

      #atlasia-eyebrow svg { width: 12px; height: 12px; display: block; }

      #atlasia-intro h2 {
        margin: 10px 0 7px;
        color: #f4f4f5;
        font-size: 20px;
        line-height: 1.3;
        letter-spacing: -.5px;
      }

      #atlasia-intro p {
        margin: 0;
        color: #a1a1aa;
        font-size: 12px;
        line-height: 1.65;
      }

      #atlasia-messages {
        flex: 1;
        min-height: 70px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 8px 12px;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
      }

      .atlasia-row {
        display: flex;
        align-items: flex-end;
        gap: 8px;
      }

      .atlasia-row.visitor { justify-content: flex-end; }

      .atlasia-avatar {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        color: #f4f4f5;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 50%;
        font-size: 13px;
      }

      .atlasia-avatar svg { width: 16px; height: 16px; display: block; }

      .atlasia-bubble {
        max-width: 88%;
        padding: 9px 11px;
        border: 1px solid rgba(255,255,255,.08);
        border-radius: 15px;
        color: #f4f4f5;
        font-size: 12px;
        line-height: 1.65;
        overflow-wrap: anywhere;
      }

      .atlasia-bubble strong { font-weight: 700; }

      .atlasia-typing {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .atlasia-dots {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .atlasia-dots i {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: #a1a1aa;
        animation: atlasia-typing 1.1s infinite ease-in-out;
      }

      .atlasia-dots i:nth-child(2) { animation-delay: .15s; }
      .atlasia-dots i:nth-child(3) { animation-delay: .3s; }

      @keyframes atlasia-typing {
        0%, 80%, 100% { opacity: .25; transform: translateY(0); }
        40% { opacity: 1; transform: translateY(-3px); }
      }

      .atlasia-assistant {
        background: rgba(255, 255, 255, 0.05);
        border-bottom-left-radius: 4px;
      }

      .atlasia-visitor {
        background: rgba(255, 255, 255, 0.13);
        border-color: rgba(255, 255, 255, 0.14);
        border-bottom-right-radius: 4px;
      }

      #atlasia-quick {
        padding: 12px 16px 14px;
        border-top: 1px solid rgba(255,255,255,.07);
      }

      #atlasia-quick-label {
        margin: 0 0 10px;
        color: #a1a1aa;
        font-size: 11px;
      }

      #atlasia-actions {
        display: grid;
        grid-template-columns: repeat(2,minmax(0,1fr));
        gap: 8px;
      }

      .atlasia-action {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: 41px;
        padding: 9px;
        text-align: left;
        color: #e4e4e7;
        background: rgba(255,255,255,.035);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 11px;
        font-size: 11px !important;
        cursor: pointer;
      }

      .atlasia-action span:first-child {
        color: #a1a1aa;
        font-size: 16px;
      }

      .atlasia-action:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.35);
      }

      #atlasia-lead {
        display: grid;
        gap: 8px;
        margin: 0 16px;
      }

      #atlasia-lead[hidden],
      #atlasia-form[hidden] { display: none !important; }

      #atlasia-lead p {
        margin: 0;
        color: #a1a1aa;
        font-size: 12px;
        line-height: 1.45;
      }

      #atlasia-lead input {
        width: 100%;
        padding: 10px 12px;
        color: white;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 12px;
        outline: none;
        font-size: 12px;
      }

      #atlasia-lead input:focus { border-color: rgba(255, 255, 255, 0.35); }

      #atlasia-lead input::placeholder { color: #71717a; }

      #atlasia-lead button {
        padding: 10px 13px;
        color: #09090b;
        background: #f4f4f5;
        border: 0;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      #atlasia-lead button:disabled { opacity: .45; cursor: not-allowed; }

      #atlasia-lead-error {
        color: #f0a8a8;
        font-size: 11px;
      }

      #atlasia-form {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 12px;
        padding: 4px 5px 4px 12px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 10px;
      }

      #atlasia-form:focus-within {
        border-color: rgba(255, 255, 255, 0.35);
        box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.06);
      }

      #atlasia-root #atlasia-input {
        width: 0;
        min-width: 0;
        flex: 1;
        padding: 4px 0;
        color: white;
        background: transparent;
        border: 0;
        outline: none;
        font-size: 12px;
      }

      #atlasia-input::placeholder { color: #71717a; }

      #atlasia-root #atlasia-send {
        padding: 5px 11px;
        color: #09090b;
        background: #f4f4f5;
        border: 0;
        border-radius: 7px;
        font-size: 11px;
        
        cursor: pointer;
      }

      #atlasia-send:disabled { opacity: .45; cursor: not-allowed; }

      #atlasia-footer {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 14px 10px;
        color: #71717a;
        font-size: 10px;
      }

      #atlasia-footer span:first-child {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      #atlasia-footer-dot {
        width: 6px;
        height: 6px;
        background: #55e5a0;
        border-radius: 50%;
      }
           #atlasia-root:has(#atlasia-panel.open) #atlasia-fab {
     opacity: 0;
     pointer-events: none;
     transform: scale(0.85);
   }


        @media(max-width:480px) {
        #atlasia-fab,
        #atlasia-root[data-button="bottom-right"] #atlasia-fab {
          width: 42px;
          height: 42px;
          right: 20px;
          bottom: 20px;
        }
        #atlasia-fab svg {
          width: 30px;
          height: 30px;
        }
                #atlasia-panel,
        #atlasia-panel[data-size="sm"],
        #atlasia-panel[data-size="md"],
        #atlasia-panel[data-size="lg"],
        #atlasia-root[data-panel="bottom-right"] #atlasia-panel,
        #atlasia-root[data-panel="bottom-right"][data-button="bottom-right"] #atlasia-panel {
          right: 20px;
          left: 20px;
          bottom: 20px;
          width: auto;
          max-width: none;
          height: min(540px, calc(100dvh - 40px));
          border-radius: 14px;
        }


        #atlasia-intro { padding: 14px 15px 9px; }
        #atlasia-messages { padding: 10px 13px; }
        #atlasia-quick { padding: 10px 13px 12px; }
        #atlasia-footer { padding: 10px 14px 12px; }
      }


      #atlasia-panel[data-size="sm"] {
  width: 280px;
  height: min(380px, calc(100dvh - 48px));
}

/* En "sm" no cabe la segunda leyenda del pie. */
#atlasia-panel[data-size="sm"] #atlasia-footer span:last-child { display: none; }

      #atlasia-panel[data-size="md"] {
        width: 340px;
        height: min(520px, calc(100dvh - 48px));
      }

      #atlasia-panel[data-size="lg"] {
        width: 400px;
        height: min(650px, calc(100dvh - 48px));
      }

      @media(prefers-reduced-motion:reduce) {
        #atlasia-fab { transition: none; }
        .atlasia-dots i { animation: none; opacity: .75; }
      }
    `;
};
},

'./icons': function (module, exports, require) {
// Íconos SVG. `atlas` es el globo terráqueo (logo por defecto).

var MARKS = {
  // Trazado basado en el ícono "earth" de Lucide (licencia ISC).
  atlas:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="10"/>' +
    '<path d="M21.54 15H17a2 2 0 0 0-2 2v4.54"/>' +
    '<path d="M7 3.34V5a3 3 0 0 0 3 3 2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17"/>' +
    '<path d="M11 21.95V18a2 2 0 0 0-2-2 2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05"/>' +
    '</svg>',
  headset:
    '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
    '<path d="M6 18v-2a10 10 0 0 1 20 0v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '<rect x="4" y="17" width="5" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/>' +
    '<rect x="23" y="17" width="5" height="8" rx="2" stroke="currentColor" stroke-width="1.8"/>' +
    '<path d="M25.5 25a4 4 0 0 1-4 4H17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>',
  chat:
    '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
    '<path d="M8 21.5 5.5 26l5-1.8A10 10 0 1 0 8 21.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M12 15h8M12 19h4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>',
};

// Minimizar / cerrar el chat.
var minimizeMark =
  '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">' +
  '<path d="M7 16h18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
  '</svg>';

module.exports = { MARKS: MARKS, minimizeMark: minimizeMark };
},
};

var cache = {};

function require(id) {
  if (!cache[id]) {
    cache[id] = { exports: {} };
    modules[id](cache[id], cache[id].exports, require);
  }
  return cache[id].exports;
}

require('./index');
})();
