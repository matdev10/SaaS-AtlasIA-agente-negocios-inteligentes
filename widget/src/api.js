'use strict';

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
