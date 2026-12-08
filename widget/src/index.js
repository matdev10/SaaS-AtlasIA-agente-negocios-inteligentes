'use strict';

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
