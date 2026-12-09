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
