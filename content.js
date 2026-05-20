/**
 * content.js — Upload Interceptor
 * ================================
 * Injected into every page. Intercepts image files before they are
 * uploaded and routes them through the adversarial protection engine.
 *
 * Interception points:
 *   1. <input type="file"> change events (standard file picker)
 *   2. XMLHttpRequest.send() with FormData bodies
 *   3. window.fetch() with FormData bodies
 *   4. MutationObserver for dynamically added inputs (SPAs like ChatGPT)
 *   5. Drag-and-drop via DataTransfer monitoring
 *   6. Clipboard paste (image paste into canvas/textarea)
 */

(function () {
  'use strict';

  // ── State ──────────────────────────────────────────────────────────────
  let protectionEnabled = true;
  let perturbIntensity  = 0.5;   // 0.0 – 1.0
  let reactiveSensitivity = 0.7; // 0.0 – 1.0
  let totalProtected    = 0;
  let isProcessing      = false;

  // ── Load saved settings ────────────────────────────────────────────────
 chrome.storage.local.get(
    ['enabled', 'intensity', 'sensitivity', 'interceptedCount'],
    (result) => {
      if (result.enabled !== undefined) protectionEnabled    = result.enabled;
      if (result.intensity !== undefined) perturbIntensity   = result.intensity;
      if (result.sensitivity !== undefined) reactiveSensitivity = result.sensitivity;
      if (result.interceptedCount !== undefined) totalProtected = result.interceptedCount;
    }
  );

  // ── React to settings changes from popup ──────────────────────────────
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.enabled    !== undefined) protectionEnabled   = changes.enabled.newValue;
    if (changes.intensity  !== undefined) perturbIntensity    = changes.intensity.newValue;
    if (changes.sensitivity !== undefined) reactiveSensitivity = changes.sensitivity.newValue;
  });

  // ── Protector instance ────────────────────────────────────────────────
  // AdversarialProtector is defined in adversarial.js (loaded before this)
  const protector = new window.AdversarialProtector();

  // ══════════════════════════════════════════════════════════════════════
  //  FILE INPUT INTERCEPTION
  // ══════════════════════════════════════════════════════════════════════

  /**
   * Patches a single <input type="file"> element to intercept its files
   * before they are used by the page. Uses capture phase so we run first.
   */
  function patchFileInput(input) {
    if (input._adversarialPatched) return;
    input._adversarialPatched = true;

    input.addEventListener('change', async (e) => {
      if (input._aiProtected) return;
      if (!protectionEnabled) return;

      const files = Array.from(input.files || []);
      const imageFiles = files.filter(f => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      // Stop the page from reading files before we process them
      e.stopImmediatePropagation();

      showToast('🔒 Applying adversarial protection...', 'processing');
      isProcessing = true;

      try {
        const dt = new DataTransfer();

        for (const file of files) {
          if (file.type.startsWith('image/')) {
            const pf = await protector.protect(file, {
              intensity:   perturbIntensity,
              sensitivity: reactiveSensitivity,
            });
            window.testProtectedFile = pf;

console.log(
  "Protected file ready:",
  pf
);
            dt.items.add(pf);
          } else {
            dt.items.add(file);
          }
        }

        // Replace the file list on the input
        input.files = dt.files;
totalProtected += imageFiles.length;
        
        persistCount();
        updateBadge();

        showToast(`✓ ${imageFiles.length} image${imageFiles.length > 1 ? 's' : ''} protected`, 'success');

      } catch (err) {
        console.error('[AI Protector] Failed to protect:', err);
        showToast('⚠ Protection failed — uploading original', 'warn');
      } finally {
        isProcessing = false;
        // Re-trigger change so the page proceeds
       // prevent recursive re-processing
input._aiProtected = true;

input.dispatchEvent(
  new Event('change', { bubbles: true })
);

setTimeout(() => {
  input._aiProtected = false;
}, 0);
      }
    }, true /* capture */);
  }

  /** Scan the document for all current file inputs */
  function scanFileInputs() {
    document.querySelectorAll('input[type="file"]').forEach(patchFileInput);
  }

  // ══════════════════════════════════════════════════════════════════════
  //  NETWORK REQUEST INTERCEPTION
  // ══════════════════════════════════════════════════════════════════════

  /**
   * Intercepts XMLHttpRequest.send() calls that contain FormData with
   * image blobs/files. This catches drag-drop and paste uploads that
   * bypass the file input element.
   */
  (function patchXHR() {

  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.send = async function(body) {

    if (
      !protectionEnabled ||
      !(body instanceof FormData)
    ) {
      return origSend.call(this, body);
    }

    let hasImage = false;

    for (const [, value] of body.entries()) {

      if (
        (value instanceof File || value instanceof Blob) &&
        value.type &&
        value.type.startsWith('image/')
      ) {
        hasImage = true;
        break;
      }
    }

    if (!hasImage) {
      return origSend.call(this, body);
    }

    try {

      const patched = await protectFormData(body);

      return origSend.call(this, patched);

    } catch (err) {

      console.warn('[AI Protector] XHR protect failed', err);

      return origSend.call(this, body);
    }
  };

})();

  /**
   * Intercepts window.fetch() calls with FormData bodies.
   * Covers modern SPA upload flows (ChatGPT, Instagram, etc.).
   */
  (function patchFetch() {

  const origFetch = window.fetch.bind(window);

  window.fetch = async function(input, init = {}) {

    if (
      !protectionEnabled ||
      !(init && init.body instanceof FormData)
    ) {
      return origFetch(input, init);
    }

    // detect REAL image uploads only
    let hasImage = false;

    for (const [, value] of init.body.entries()) {

      if (
        (value instanceof File || value instanceof Blob) &&
        value.type &&
        value.type.startsWith('image/')
      ) {
        hasImage = true;
        break;
      }
    }

    // ignore Gmail internal requests
    if (!hasImage) {
      return origFetch(input, init);
    }

    try {

      init = {
        ...init,
        body: await protectFormData(init.body)
      };

    } catch (err) {

      console.warn('[AI Protector] Fetch protect failed', err);

      return origFetch(input, init);
    }

    return origFetch(input, init);
  };

})();
  /**
   * Scans a FormData object, replaces any image File/Blob entries with
   * their adversarially protected equivalents.
   * @param {FormData} fd
   * @returns {Promise<FormData>}
   */
  async function protectFormData(fd) {
    const newFd = new FormData();
    const promises = [];

    for (const [key, value] of fd.entries()) {
      if ((value instanceof File || value instanceof Blob) &&
          value.type.startsWith('image/')) {

        const fileObj = value instanceof File
          ? value
          : new File([value], 'image.png', { type: value.type });

        promises.push(
          protector.protect(fileObj, {
            intensity:   perturbIntensity,
            sensitivity: reactiveSensitivity,
          }).then(pf => {
            newFd.append(key, pf, pf.name);
           totalProtected += 1;
          }).catch(() => {
            newFd.append(key, value, value instanceof File ? value.name : 'image.png');
          })
        );

      } else {
        newFd.append(key, value);
      }
    }

    await Promise.all(promises);
    persistCount();
    updateBadge();
    return newFd;
  }

  // ══════════════════════════════════════════════════════════════════════
  //  DOM OBSERVER — handles SPAs that inject inputs after page load
  // ══════════════════════════════════════════════════════════════════════

  const observer = new MutationObserver((mutations) => {
    for (const mut of mutations) {
      for (const node of mut.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        if (node.matches && node.matches('input[type="file"]')) {
          patchFileInput(node);
        }

        if (node.querySelectorAll) {
          node.querySelectorAll('input[type="file"]').forEach(patchFileInput);
        }
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree:   true,
  });

  // ══════════════════════════════════════════════════════════════════════
  //  UI HELPERS
  // ══════════════════════════════════════════════════════════════════════

  /** Show a floating toast notification */
  function showToast(message, type = 'info') {
    // Remove any existing toast
    const existing = document.getElementById('aap-toast');
    if (existing) existing.remove();

    const colorMap = {
      processing: '#00aaff',
      success:    '#00ff88',
      warn:       '#ffaa00',
      error:      '#ff4444',
    };
    const color = colorMap[type] || '#ffffff';

    const toast = document.createElement('div');
    toast.id = 'aap-toast';
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: rgba(10, 10, 10, 0.95);
      color: ${color};
      font-family: 'Courier New', monospace;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.5px;
      padding: 10px 18px;
      border: 1px solid ${color};
      border-radius: 3px;
      z-index: 2147483647;
      box-shadow: 0 0 20px ${color}44, 0 4px 12px rgba(0,0,0,0.5);
      transition: opacity 0.4s ease;
      pointer-events: none;
      max-width: 320px;
      backdrop-filter: blur(6px);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);

    // Auto-remove
    const delay = type === 'processing' ? 10000 : 2800;
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 400);
    }, delay);
  }

  /** Send badge update to background service worker */
  function updateBadge() {
    chrome.runtime.sendMessage({
      type:  'UPDATE_BADGE',
      count: totalProtected,
    }).catch(() => {/* extension context may be gone */});
  }
  // Persist running count to storage
async function persistCount() {

  try {

    await chrome.storage.local.set({
      interceptedCount: totalProtected
    });

  } catch (err) {

    console.error(
      '[AI Protector] persistCount failed:',
      err
    );
  }
}

  /** Persist running count to storage */
  

  // ── Initial scan ───────────────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanFileInputs);
  } else {
    scanFileInputs();
  }

})();