'use strict';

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
