/**
 * Orchard Error Boundary
 * Catches fatal JavaScript errors and displays them on screen.
 *
 * RECOVERY POLICY (tiered, lifecycle-aware, immutable):
 *
 *   EXTERNAL / CROSS-ORIGIN / EXTENSION ERRORS
 *   → Logged to console only. Never blocks the UI.
 *
 *   STORAGE / PERSISTENCE ERRORS
 *   → NEVER auto-reload. Always diagnostic + manual button.
 *     Reloading may compound data corruption.
 *
 *   RUNTIME ERRORS (post-init)
 *   → NEVER auto-reload. Always diagnostic + manual button.
 *     Unsaved financial state may exist in memory.
 *
 *   STARTUP ERRORS (pre-init)
 *   → Exactly ONE automatic retry, gated by:
 *       1. navigator.onLine === true
 *       2. sessionStorage is accessible
 *       3. No prior retry in this session
 *     If any gate fails → diagnostic + manual button.
 *
 * DESIGN CONSTRAINTS:
 * - This is a REGULAR script, NOT a module. Zero dependencies.
 * - It must work even if the module system is completely broken.
 * - All styles are inline. No external CSS dependency.
 * - The boundary does not intentionally serialize arbitrary application objects
 *   or application state. Error messages/stacks may be displayed for local
 *   debugging and should not contain financial data.
 * - The boundary owns the lifecycle state. app.js signals completion.
 */

(function() {
  'use strict';

  // ─── DOUBLE-BINDING GUARD ──────────────────────────────────────────
  if (window.__orchardErrorBoundary) return;
  window.__orchardErrorBoundary = true;

  // ─── LIFECYCLE HANDSHAKE ───────────────────────────────────────────
  // The boundary owns this flag. app.js sets it to true when initialization
  // is fully complete. Until then, the app is in "startup" phase.
  window.__orchardMounted = false;

  // ─── CONSTANTS ─────────────────────────────────────────────────────
  const STORAGE_KEY = '__orchard_startup_retry';
  const MAX_AUTO_RETRIES = 1;

  // ─── VERSION RESOLUTION ────────────────────────────────────────────
  // app.js sets window.__orchardVersion. The boundary never hardcodes it.
  function getVersion() {
    try {
      return window.__orchardVersion || 'unknown';
    } catch {
      return 'unknown';
    }
  }

  // ─── LIFECYCLE COMPLETION HOOK ─────────────────────────────────────
  // When app.js finishes initialization, it sets __orchardMounted = true.
  // We intercept that assignment to clear retry state.
  let _mounted = false;
  Object.defineProperty(window, '__orchardMounted', {
    get: function() { return _mounted; },
    set: function(value) {
      _mounted = !!value;
      if (_mounted) {
        // Startup succeeded. Clear the retry marker so a future failure
        // in this same tab session gets a fresh retry attempt.
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          // If we can't clear it, the worst case is the next failure
          // won't auto-reload — which is the safe fallback anyway.
        }
      }
    },
    configurable: true
  });

  // ─── ONLINE CHECK ──────────────────────────────────────────────────
  function isOnline() {
    return typeof navigator !== 'undefined' && navigator.onLine !== false;
  }

  // ─── SESSION STORAGE GATE ──────────────────────────────────────────
  /**
   * Returns the retry count (0+), or null if storage is unreadable.
   * null means "I cannot safely track state — do not auto-reload."
   */
  function getRetryCount() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return 0;
      const data = JSON.parse(raw);
      return typeof data.count === 'number' ? data.count : 0;
    } catch {
      return null;
    }
  }

  /**
   * Writes retry state. Returns true on success, false on failure.
   */
  function setRetryState(count) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ count: count }));
      return true;
    } catch {
      return false;
    }
  }

  // ─── HTML ESCAPE ───────────────────────────────────────────────────
  function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    if (typeof text !== 'string') {
      try {
        text = String(text);
      } catch {
        text = '[unreadable]';
      }
    }
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ─── SAFE ERROR EXTRACTION ─────────────────────────────────────────
  /**
   * Extracts only safe, non-sensitive information.
   * For Error objects: message and stack are acceptable for local debugging.
   * For arbitrary objects: ONLY the constructor name. Never properties.
   */
  function safeErrorDetails(error) {
    if (error instanceof Error) {
      return error.stack || error.message || 'Error with no details';
    }
    if (typeof error === 'object' && error !== null) {
      const typeName = error.constructor && error.constructor.name
        ? error.constructor.name
        : 'Object';
      return `[${typeName}] — details hidden for security`;
    }
    return String(error);
  }

  // ─── ERROR SOURCE CLASSIFICATION ───────────────────────────────────
  /**
   * window.onerror channel:
   * - Clearly external/cross-origin: ignore
   * - Everything else: treat as Orchard (never silently discard ambiguous)
   */
  function classifyOnErrorSource(source, message, error) {
    // The canonical cross-origin signature: stripped message, no details
    if (message === 'Script error.' && !source && !error) {
      return 'external';
    }

    // Known external patterns (common extension injection signatures)
    if (source && (
      source.includes('chrome-extension://') ||
      source.includes('moz-extension://') ||
      source.includes('safari-extension://')
    )) {
      return 'external';
    }

    // Ambiguous errors are treated as Orchard.
    // Never silently discard an error we cannot confidently identify as external.
    return 'orchard';
  }

  /**
   * unhandledrejection channel:
   * Promise rejections do not carry source/line/column information.
   * We classify based on the rejected value alone.
   */
  function classifyRejection(reason) {
    // If it's an Error, it's likely from our code
    if (reason instanceof Error) {
      return 'orchard';
    }
    // If it's a primitive or null, it's ambiguous but probably ours
    if (reason === null || typeof reason !== 'object') {
      return 'orchard';
    }
    // Object rejections are ambiguous — treat as orchard but with limited info
    return 'orchard';
  }

  // ─── ERROR CLASSIFICATION (storage vs startup vs runtime) ──────────
  /**
   * STG 2: Conservative storage detection.
   * Only highly recognizable IndexedDB/quota signals.
   * "database" and "storage" are too broad — Orchard will use those words
   * in ordinary runtime contexts. Defer authoritative classification
   * to the future persistence layer.
   */
  function classifyErrorType(message) {
    const msg = (message || '').toLowerCase();
    if (msg.includes('quotaexceeded') ||
        msg.includes('indexeddb') ||
        msg.includes('idb')) {
      return 'storage';
    }
    if (!window.__orchardMounted) {
      return 'startup';
    }
    return 'runtime';
  }

  // ─── DIAGNOSTIC RENDERER (with safety net) ───────────────────────
  function renderDiagnostic(title, details, errorClass) {
    try {
      const version = getVersion();
      const isStorageError = errorClass === 'storage';
      const isStartupError = errorClass === 'startup';

      const container = 'background:#0a0a0a;color:#ff6b6b;padding:20px;font-family:SF Mono,Monaco,Courier New,monospace;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word;min-height:100vh;box-sizing:border-box;';
      const h2 = 'color:#ff6b6b;margin:0 0 12px 0;font-size:18px;';
      const detailBlock = 'color:#e0e0e0;margin-bottom:16px;';
      const footer = 'color:#666;font-size:11px;margin-top:24px;border-top:1px solid #333;padding-top:12px;';
      const btn = 'background:#1a1a2e;color:#e0e0e0;border:1px solid #444;padding:10px 20px;font-size:14px;margin-top:16px;cursor:pointer;border-radius:4px;font-family:inherit;';
      const warning = 'color:#ffaa44;margin-top:12px;font-size:12px;';

      let extra = '';
      if (isStorageError) {
        extra = `<div style="${warning}">⚠️ This error involves storage. Your data may be at risk. Do not reload repeatedly.</div>`;
      } else if (isStartupError) {
        extra = `<div style="${warning}">Automatic recovery was unavailable or already used. Please reload manually.</div>`;
      }

      const html = `
        <div style="${container}">
          <h2 style="${h2}">🚨 ${escapeHtml(title)}</h2>
          <div style="${detailBlock}">${escapeHtml(details)}</div>
          ${extra}
          <button style="${btn}" onclick="location.reload()">↻ Reload Orchard</button>
          <div style="${footer}">
            Orchard v${escapeHtml(version)} · Tap and hold to copy this error
          </div>
        </div>
      `;

      if (document.body) {
        document.body.innerHTML = html;
      } else {
        document.addEventListener('DOMContentLoaded', function() {
          document.body.innerHTML = html;
        });
      }
    } catch (renderError) {
      // PRIMARY RENDER FAILED — nuclear fallback using textContent safety
      try {
        const safeTitle = escapeHtml(title);
        const safeDetails = escapeHtml(details);
        const safeVersion = escapeHtml(getVersion());
        document.write(
          '<pre style="background:#000;color:#f00;padding:20px;font-family:monospace;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word;min-height:100vh;box-sizing:border-box;">' +
          '🚨 ORCHARD FATAL ERROR\n\n' +
          safeTitle + '\n\n' +
          safeDetails + '\n\n' +
          'Version: ' + safeVersion + '\n\n' +
          'Please reload the page.' +
          '</pre>'
        );
      } catch {
        // Nothing more can be done. The browser has failed us.
      }
    }
  }

  // ─── MAIN ERROR HANDLER ────────────────────────────────────────────
  /**
   * Automatic reload is a startup recovery mechanism,
   * not a general error recovery mechanism.
   */
  function handleError(message, source, lineno, colno, error, fromPromise) {
    // Always log
    console.error('[Orchard Error Boundary]', {
      phase: window.__orchardMounted ? 'post-init' : 'pre-init',
      fromPromise,
      message, source, lineno, colno
    });

    // ─── BRANCH 1: EXTERNAL / CROSS-ORIGIN ───────────────────────────
    if (!fromPromise) {
      const sourceClass = classifyOnErrorSource(source, message, error);
      if (sourceClass === 'external') {
        console.log('[Orchard Error Boundary] Ignored: external/cross-origin error');
        return true;
      }
    }
    // Promise rejections: classify by value, never silently discard
    if (fromPromise) {
      const rejectionClass = classifyRejection(error);
      if (rejectionClass !== 'orchard') {
        console.log('[Orchard Error Boundary] Ignored: external rejection');
        return true;
      }
    }

    const errorType = classifyErrorType(message);

    // ─── BRANCH 2: STORAGE ERRORS ───────────────────────────────────
    // NEVER auto-reload. May compound corruption.
    if (errorType === 'storage') {
      const details = error instanceof Error
        ? (error.stack || error.message)
        : safeErrorDetails(error || message);
      renderDiagnostic('Storage Error',
        `Message: ${message || 'Unknown'}\nSource: ${source || 'unknown'}\nLine: ${lineno || '?'}\n\nYour data may be at risk. Please check your device storage before reloading.`,
        'storage');
      return true;
    }

    // ─── BRANCH 3: RUNTIME ERRORS ───────────────────────────────────
    // NEVER auto-reload. Unsaved state may exist.
    if (errorType === 'runtime') {
      const details = error instanceof Error
        ? (error.stack || error.message)
        : safeErrorDetails(error || message);
      renderDiagnostic('Runtime Error', details, 'runtime');
      return true;
    }

    // ─── BRANCH 4: STARTUP ERRORS ────────────────────────────────────
    // Exactly ONE automatic retry, heavily gated.

    // Gate 1: must be online
    if (!isOnline()) {
      renderDiagnostic('Startup Error (Offline)',
        `Message: ${message || 'Unknown'}\nSource: ${source || 'unknown'}\nLine: ${lineno || '?'}\n\nYou appear to be offline. Orchard cannot automatically recover while offline. Please check your connection and reload manually.`,
        'startup');
      return true;
    }

    // Gate 2: sessionStorage must be accessible
    const retryCount = getRetryCount();
    if (retryCount === null) {
      renderDiagnostic('Startup Error',
        `Message: ${message || 'Unknown'}\nSource: ${source || 'unknown'}\nLine: ${lineno || '?'}\n\nAutomatic recovery is unavailable. Please reload manually.`,
        'startup');
      return true;
    }

    // Gate 3: no prior retries this session
    if (retryCount >= MAX_AUTO_RETRIES) {
      renderDiagnostic('Startup Error',
        `Message: ${message || 'Unknown'}\nSource: ${source || 'unknown'}\nLine: ${lineno || '?'}\n\nAutomatic recovery was already attempted and failed. Please reload manually or check your connection.`,
        'startup');
      return true;
    }

    // All gates passed — attempt exactly one auto-reload
    if (!setRetryState(retryCount + 1)) {
      renderDiagnostic('Startup Error',
        `Message: ${message || 'Unknown'}\nSource: ${source || 'unknown'}\nLine: ${lineno || '?'}\n\nCould not prepare automatic recovery. Please reload manually.`,
        'startup');
      return true;
    }

    console.log('[Orchard Error Boundary] Auto-reloading (attempt ' + (retryCount + 1) + ')...');
    location.reload();
    return true;
  }

  // ─── CATCHER 1: Synchronous Errors (window.onerror) ────────────────
  window.onerror = function(message, source, lineno, colno, error) {
    return handleError(message, source, lineno, colno, error, false);
  };

  // ─── CATCHER 2: Unhandled Promise Rejections ───────────────────────
  window.onunhandledrejection = function(event) {
    const reason = event.reason;
    let message, error;

    if (reason instanceof Error) {
      message = reason.message;
      error = reason;
    } else {
      message = safeErrorDetails(reason);
      error = reason;
    }

    // Promise rejections have no source/line info from the browser
    handleError(message, '', 0, 0, error, true);
    event.preventDefault();
  };

  // ─── SIGNAL ACTIVE ─────────────────────────────────────────────────
  console.log('[Orchard] Error boundary active. Phase: pre-init.');

})();
