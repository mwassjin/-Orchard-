/**
 * Orchard App Bootstrap
 * Initializes the application. This is the root ES6 module loaded by index.html.
 *
 * STG 2 LIFECYCLE INVARIANT:
 *   mounted() signals that STG 2 bootstrap initialisation completed
 *   successfully, the initial UI was rendered into the DOM, and the
 *   error-recovery boundary has been informed. It does not imply that
 *   persistence, services, transactional readiness, or full application
 *   readiness have been established.
 *
 * FUTURE EVOLUTION:
 *   As persistence and services are introduced, this invariant will expand.
 *   A full state machine (initializing → storageReady → uiReady → fullyMounted)
 *   will be documented in the Architecture when those stages arrive.
 *   For STG 2, keep it minimal: one transition from startup to runtime.
 */

// ─── RUNTIME VERSION ───────────────────────────────────────────────
// The error boundary reads this to display the version in diagnostics.
// Hardcoded for STG 2. Will be centralized in config/constants.js later.
window.__orchardVersion = '0.1.0';

// ─── STEP 1: VERIFY THE SAFETY NET EXISTS ──────────────────────────
// app.js assumes the error boundary loaded before it. If that assumption
// is false, we cannot safely recover from errors. Display a fatal
// diagnostic and stop. Never silently continue without the boundary.
if (!window.__orchardBoundary || typeof window.__orchardBoundary.mounted !== 'function') {
  document.body.innerHTML = `
    <div style="background:#0a0a0a;color:#ff6b6b;padding:20px;font-family:SF Mono,Monaco,Courier New,monospace;font-size:13px;line-height:1.6;white-space:pre-wrap;min-height:100vh;box-sizing:border-box;">
      <h2 style="color:#ff6b6b;margin:0 0 12px 0;font-size:18px;">🚨 Orchard Cannot Start</h2>
      <div style="color:#e0e0e0;margin-bottom:16px;">
        The error boundary (js/error-boundary.js) is missing or failed to load.
        Without it, Orchard cannot safely recover from errors.
      </div>
      <div style="color:#666;font-size:11px;margin-top:24px;border-top:1px solid #333;padding-top:12px;">
        Please ensure index.html loads js/error-boundary.js before js/app.js.
      </div>
    </div>
  `;
  console.error('[Orchard] FATAL: Error boundary missing. Halting.');
} else {
  // ─── STEP 2: VERIFY WE LOADED THROUGH index.html ─────────────────
  // If #app doesn't exist, the user opened this file directly.
  // This is a known configuration condition, not a crash.
  const app = document.getElementById('app');

  if (!app) {
    document.body.innerHTML = `
      <div style="padding:20px;font-family:sans-serif;background:#0f0f23;color:#e0e0e0;min-height:100vh;">
        <div style="font-size:48px;margin-bottom:12px;">🍊</div>
        <h1 style="font-size:24px;margin-bottom:8px;">Orchard</h1>
        <p style="color:#888;">This file must be opened through <code>index.html</code>.</p>
        <p style="color:#666;font-size:14px;margin-top:16px;">Direct access to <code>app.js</code> is not supported.</p>
      </div>
    `;
    console.warn('[Orchard] app.js loaded without index.html. Halting.');
  } else {
    // ─── STEP 3: NORMAL BOOTSTRAP PATH ─────────────────────────────

    // Temporary smoke test: uncomment to verify the error boundary works.
    // After testing, re-comment before committing.
    // throw new Error('TEST: Verify error boundary catches deliberate crashes');

    // Render the welcome screen with entrance animation
    app.innerHTML = `
      <style>
        .orchard-welcome {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          background: radial-gradient(circle at center, #151936 0%, #0f1024 45%, #080914 100%);
          color: #e0e0e0;
          overflow: hidden;
        }

        .orchard-content {
          opacity: 0;
          transform: translateY(10px);
          animation: orchardContentIn 700ms ease-out 350ms forwards;
        }

        .orchard-orange {
          font-size: 64px;
          opacity: 0;
          transform: scale(0.72);
          animation:
            orchardOrangeIn 650ms cubic-bezier(.2,.8,.2,1) 100ms forwards,
            orchardOrangeGlow 1400ms ease-in-out 650ms forwards;
        }

        .orchard-title {
          margin: 16px 0 8px;
          font-size: 28px;
          color: #e0e0e0;
        }

        .orchard-subtitle {
          margin: 0;
          color: #888;
        }

        .orchard-version {
          margin-top: 24px;
          font-size: 12px;
          color: #666;
          opacity: 0;
          animation: orchardMetaIn 500ms ease-out 1100ms forwards;
        }

        @keyframes orchardOrangeIn {
          from {
            opacity: 0;
            transform: scale(0.72);
          }

          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes orchardContentIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes orchardMetaIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes orchardOrangeGlow {
          0% {
            filter: drop-shadow(0 0 0 transparent);
          }

          50% {
            filter: drop-shadow(0 0 12px rgba(255, 165, 0, 0.22));
          }

          100% {
            filter: drop-shadow(0 0 4px rgba(255, 165, 0, 0.08));
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .orchard-content,
          .orchard-orange,
          .orchard-version {
            animation: none;
            opacity: 1;
            transform: none;
          }
        }
      </style>

      <main class="orchard-welcome">
        <div class="orchard-content">
          <div class="orchard-orange" aria-hidden="true">🍊</div>
          <h1 class="orchard-title">Orchard</h1>
          <p class="orchard-subtitle">Your financial garden</p>
          <p class="orchard-version">v0.1.0 · Seed planted</p>
        </div>
      </main>
    `;

    // ─── STEP 4: LIFECYCLE HANDSHAKE ───────────────────────────────
    // LIFECYCLE HANDSHAKE: Explicit contract with js/error-boundary.js.
    // Calling mounted() signals that STG 2 bootstrap initialisation
    // completed successfully, the initial UI was rendered into the DOM,
    // and the error-recovery boundary has been informed.
    //
    // CRITICAL: This must fire IMMEDIATELY after DOM rendering.
    // Do NOT wait for CSS animations to complete.
    // Do not remove or reorder without reviewing error-boundary.js.
    window.__orchardBoundary.mounted();

    console.log('[Orchard] App initialized successfully.');
  }
}
