/**
 * popup.js — Updated Popup Controller
 * ====================================
 * Fully synchronized with popup.html IDs.
 */

'use strict';

// ─────────────────────────────────────────────────────────────
// DOM REFERENCES (MATCH popup.html)
// ─────────────────────────────────────────────────────────────
const enabledToggle     = document.getElementById('togCk');
const toggleRow         = document.getElementById('togRow');
const toggleDesc        = document.getElementById('togDesc');

const statusDot         = document.getElementById('dot');
const statusText        = document.getElementById('sText');
const countBadge        = document.getElementById('cnt');

const intensitySlider   = document.getElementById('intSlider');
const intensityVal      = document.getElementById('intVal');

const sensitivitySlider = document.getElementById('senSlider');
const sensitivityVal    = document.getElementById('senVal');

const totalCount        = document.getElementById('totalN');
const resetBtn          = document.getElementById('resetBtn');
const pageIndicator     = document.getElementById('pageHost');

const dropZone          = document.getElementById('dropZone');
const verifyInput       = document.getElementById('verifyFileInput');
const verifyResult      = document.getElementById('verifyResult');
const tamperCanvas =
  document.getElementById('tamperCanvas');

const tamperCtx =
  tamperCanvas.getContext('2d');
// ─────────────────────────────────────────────────────────────
// LOAD SETTINGS
// ─────────────────────────────────────────────────────────────
chrome.storage.local.get(
  ['enabled', 'intensity', 'sensitivity', 'interceptedCount'],
  (result) => {

    const enabled = result.enabled !== undefined
      ? result.enabled
      : true;

    const intensity = result.intensity !== undefined
      ? result.intensity
      : 0.5;

    const sensitivity = result.sensitivity !== undefined
      ? result.sensitivity
      : 0.7;

    const count = result.interceptedCount || 0;

    // Toggle
    enabledToggle.checked = enabled;
    applyToggleUI(enabled);

    // Sliders
    intensitySlider.value = Math.round(intensity * 100);
    sensitivitySlider.value = Math.round(sensitivity * 100);

    intensityVal.textContent = `${intensitySlider.value}%`;
    sensitivityVal.textContent = `${sensitivitySlider.value}%`;

    updateTrackFill(intensitySlider, '#00ff88');
    updateTrackFill(sensitivitySlider, '#00ccff');

    // Count
    setCount(count);
  }
);

// ─────────────────────────────────────────────────────────────
// CURRENT TAB HOST
// ─────────────────────────────────────────────────────────────
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {

  if (!tabs[0]?.url) return;

  try {
    const host = new URL(tabs[0].url).hostname;
    pageIndicator.textContent = host;
  } catch {
    pageIndicator.textContent = '—';
  }
});

// ─────────────────────────────────────────────────────────────
// TOGGLE
// ─────────────────────────────────────────────────────────────
enabledToggle.addEventListener('change', () => {

  const enabled = enabledToggle.checked;

  chrome.storage.local.set({ enabled });

  applyToggleUI(enabled);
});

// Whole row clickable
// except actual switch click

toggleRow.addEventListener('click', (e) => {

  if (e.target.closest('.sw')) return;

  enabledToggle.checked = !enabledToggle.checked;
  enabledToggle.dispatchEvent(new Event('change'));
});

function applyToggleUI(enabled) {

  toggleRow.classList.remove('on', 'off');
  toggleRow.classList.add(enabled ? 'on' : 'off');

  toggleDesc.textContent = enabled
    ? 'Intercepting all image uploads'
    : 'Protection disabled — uploads pass through';

  statusText.textContent = enabled
    ? 'PROTECTION ACTIVE'
    : 'PROTECTION DISABLED';

  if (enabled) {
    statusDot.classList.remove('off');
  } else {
    statusDot.classList.add('off');
  }
}

// ─────────────────────────────────────────────────────────────
// INTENSITY SLIDER
// ─────────────────────────────────────────────────────────────
intensitySlider.addEventListener('input', () => {

  const pct = parseInt(intensitySlider.value, 10);

  intensityVal.textContent = `${pct}%`;

  chrome.storage.local.set({
    intensity: pct / 100
  });

  updateTrackFill(intensitySlider, '#00ff88');
});

// ─────────────────────────────────────────────────────────────
// SENSITIVITY SLIDER
// ─────────────────────────────────────────────────────────────
sensitivitySlider.addEventListener('input', () => {

  const pct = parseInt(sensitivitySlider.value, 10);

  sensitivityVal.textContent = `${pct}%`;

  chrome.storage.local.set({
    sensitivity: pct / 100
  });

  updateTrackFill(sensitivitySlider, '#00ccff');
});

// ─────────────────────────────────────────────────────────────
// RESET COUNTER
// ─────────────────────────────────────────────────────────────
resetBtn.addEventListener('click', () => {

  chrome.storage.local.set({
    interceptedCount: 0
  });

  chrome.runtime.sendMessage({
    type: 'RESET_COUNT'
  }).catch(() => {});

  setCount(0);

  const old = resetBtn.textContent;

  resetBtn.textContent = '✓ COUNTER RESET';
  resetBtn.style.color = '#00ff88';
  resetBtn.style.borderColor = '#00ff88';

  setTimeout(() => {
    resetBtn.textContent = old;
    resetBtn.style.color = '';
    resetBtn.style.borderColor = '';
  }, 1600);
});

// ─────────────────────────────────────────────────────────────
// LIVE STORAGE UPDATE
// ─────────────────────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes, area) => {

  if (area !== 'local') return;

  if (changes.interceptedCount !== undefined) {
    setCount(changes.interceptedCount.newValue || 0);
  }
});

// ─────────────────────────────────────────────────────────────
// COUNT UPDATE
// ─────────────────────────────────────────────────────────────
function setCount(n) {

  totalCount.textContent = n;
  countBadge.textContent = `${n} protected`;
}

// ─────────────────────────────────────────────────────────────
// SLIDER VISUAL FILL
// ─────────────────────────────────────────────────────────────
function updateTrackFill(input, color) {

  const pct = (
    (input.value - input.min) /
    (input.max - input.min)
  ) * 100;

  input.style.background =
    `linear-gradient(to right,
      ${color} 0%,
      ${color} ${pct}%,
      #111822 ${pct}%,
      #111822 100%)`;
}

// ─────────────────────────────────────────────────────────────
// TAMPER VERIFICATION
// ─────────────────────────────────────────────────────────────
const verifier = new window.AdversarialProtector();

// open picker

dropZone.addEventListener('click', () => {
  verifyInput.click();
});

// drag enter

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag');
});

// drag leave

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag');
});

// drop file

dropZone.addEventListener('drop', async (e) => {

  e.preventDefault();
  dropZone.classList.remove('drag');

  const file = e.dataTransfer.files[0];

  if (file) {
    await verifyImage(file);
  }
});

// file picker

verifyInput.addEventListener('change', async () => {

  const file = verifyInput.files[0];

  if (file) {
    await verifyImage(file);
  }
});

// verification

async function verifyImage(file) {

  try {

    verifyResult.style.display = 'block';
    verifyResult.className = '';

    verifyResult.textContent =
      'Analyzing protection layers...';

    tamperCanvas.style.display = 'none';

    const result =
      await verifier.verifyTamper(file);

    if (result.status === 'CLEAN') {

      verifyResult.classList.add('clean');

    } else if (result.status === 'TAMPERED') {

      verifyResult.classList.add('tamper');

      // SHOW CORRUPTED IMAGE
      if (result.corruptedBlob) {

        const img = new Image();

        img.onload = () => {

          tamperCanvas.width =
            img.width;

          tamperCanvas.height =
            img.height;

          tamperCtx.drawImage(
            img,
            0,
            0
          );

          tamperCanvas.style.display =
            'block';
        };

        img.src =
          URL.createObjectURL(
            result.corruptedBlob
          );
      }

    } else {

      verifyResult.classList.add('nomark');
    }

    verifyResult.textContent =
      result.detail;

  } catch (err) {

    verifyResult.style.display = 'block';

    verifyResult.className =
      'tamper';

    verifyResult.textContent =
      'Verification failed.';

    console.error(err);
  }
}
console.log('[AI Protector] Popup initialized successfully');