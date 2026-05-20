/**
 * background.js — Service Worker (Manifest V3)
 * ==============================================
 * Handles:
 *   - Extension lifecycle (install, update)
 *   - Badge state management (ON/OFF + count display)
 *   - Message relay between content scripts and popup
 *   - Default settings initialization
 */

'use strict';

// ── Default settings ────────────────────────────────────────────────────
const DEFAULTS = {
  enabled:          true,
  intensity:        0.5,
  sensitivity:      0.7,
  interceptedCount: 0,
};

// ── Installation / Update ───────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    // First install: set defaults
    await chrome.storage.local.set(DEFAULTS);
    console.log('[AI Protector] Extension installed. Defaults set.');
  } else if (reason === 'update') {
    // On update: merge in any new default keys without overwriting existing
    const existing = await chrome.storage.local.get(Object.keys(DEFAULTS));
    const merged = { ...DEFAULTS, ...existing };
    await chrome.storage.local.set(merged);
    console.log('[AI Protector] Extension updated.');
  }

  refreshBadge();
});

// ── Message handling ────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  if (message.type === 'UPDATE_BADGE') {
    // Content script reports a new protected image
    const count = message.count || 0;
    updateCountBadge(count);
    return false;
  }

if (message.type === 'GET_STATUS') {

  (async () => {

    try {

      const result = await chrome.storage.local.get(
        Object.keys(DEFAULTS)
      );

      sendResponse({
        ...DEFAULTS,
        ...result
      });

    } catch (err) {

      console.warn('[AI Protector]', err);

      try {
        sendResponse(DEFAULTS);
      } catch {}
    }

  })();

  return true;
}

  if (message.type === 'RESET_COUNT') {
    chrome.storage.local.set({ interceptedCount: 0 });
    chrome.action.setBadgeText({ text: '' });
    sendResponse({ ok: true });
    return false;
  }
});

// ── Storage change listener ──────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;

  if (changes.enabled !== undefined) {
    const on = changes.enabled.newValue;
    chrome.action.setBadgeText({ text: on ? 'ON' : 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: on ? '#00aa55' : '#cc2200' });
  }

  if (changes.interceptedCount !== undefined) {
    const count = changes.interceptedCount.newValue;
    if (count > 0) updateCountBadge(count);
  }
});

// ── Badge helpers ────────────────────────────────────────────────────────

async function refreshBadge() {
  const { enabled, interceptedCount } = await chrome.storage.local.get(['enabled', 'interceptedCount']);
  const isOn = enabled !== false;

  if (interceptedCount > 0) {
    updateCountBadge(interceptedCount);
  } else {
    chrome.action.setBadgeText({ text: isOn ? 'ON' : 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: isOn ? '#00aa55' : '#cc2200' });
  }
}

function updateCountBadge(count) {
  const label = count >= 1000 ? '999+' : String(count);
  chrome.action.setBadgeText({ text: label });
  chrome.action.setBadgeBackgroundColor({ color: '#00aa55' });
}
