/**
 * adversarial.js — Balanced Adversarial Protection
 * Better visual quality + tamper detection
 */

const MAX_DIM = 1200;

class AdversarialProtector {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', {
      willReadFrequently: true
    });
  }

  async protect(imageFile, opts = {}) {
    const intensity = opts.intensity ?? 0.45;
    const sensitivity = opts.sensitivity ?? 0.75;

    return new Promise((resolve, reject) => {
      console.log("Protection started");
      const img = new Image();
      const url = URL.createObjectURL(imageFile);

      img.onload = () => {
        URL.revokeObjectURL(url);

        const { w, h } = this._scaledDims(img.width, img.height);

        this.canvas.width = w;
        this.canvas.height = h;

        this.ctx.clearRect(0, 0, w, h);
        this.ctx.drawImage(img, 0, 0, w, h);

        const imageData = this.ctx.getImageData(0, 0, w, h);

        const seed = Math.random() * 0xFFFFFFFF >>> 0;

        // ---------- Protection Layers ----------
        this._layerFGSM(imageData, seed, intensity);
this._layerStrongCascade(
  imageData.data,
  w,
  h,
  sensitivity
);

this._layerGlobalSynchronization(
  imageData.data,
  w,
  h,
  intensity
);
this._layerForensicAmplification(
  imageData.data,
  w,
  h,
  intensity
);
        this._layerFragileTraps(imageData, sensitivity);

        // embed marker LAST
this._embedMarker(
  imageData,
  w,
  h,
  seed,
  0
);
        this.ctx.putImageData(imageData, 0, 0);

        // Higher JPEG quality for cleaner output
        this.canvas.toBlob(blob => {

  // Safety check
  if (!blob) {
    reject(new Error('Blob generation failed'));
    return;
  }

  try {

    const protectedFile = new File(
      [blob],
      imageFile.name.replace(/\.\w+$/, '.jpg'),
      {
        type: 'image/jpeg',
        lastModified: Date.now()
      }
    );
console.log("Protection completed");
    resolve(protectedFile);

  } catch (err) {

    reject(err);
  }

}, 'image/jpeg', 0.96);

      };

      img.onerror = (e) => {
  console.error("IMAGE LOAD ERROR:", e);
  reject(new Error('Image load failed'));
};

      img.src = url;
    });
  }

  // =========================================================
  // BALANCED CASCADE LAYER
  // =========================================================

  /**
 * Layer 2 — Cascading Dependency Embedding
 * ========================================
 *
 * Purpose:
 * - Create semi-fragile structural instability
 * - Amplify recompression/crop/resize artifacts
 * - Produce cascading corruption under manipulation
 */
_layerStrongCascade(data, width, height, intensity = 0.45) {

  const BLOCK = 8;

  const clamp = (v) =>
    Math.max(0, Math.min(255, v));

  for (let y = 1; y < height - 1; y++) {

    for (let x = 1; x < width - 1; x++) {

      const idx = (y * width + x) * 4;

      const left =
       ((y * width + (x - 1)) * 4);

      const top =
        (((y - 1) * width + x) * 4);

      const diagonal =
        (((y - 1) * width + (x - 1)) * 4);

      const right =
        ((y * width + (x + 1)) * 4);

      const bottom =
        (((y + 1) * width + x) * 4);

      const bx = x % BLOCK;
      const by = y % BLOCK;

      const phase = Math.sin(
        (bx + by) * Math.PI / BLOCK
      );

      for (let c = 0; c < 3; c++) {
 const current = data[idx + c];

        const L = data[left + c];
        const T = data[top + c];
        const D = data[diagonal + c];
        const R = data[right + c];
        const B = data[bottom + c];

        const texture = (
          Math.abs(current - L) +
          Math.abs(current - T) +
          Math.abs(current - R) +
          Math.abs(current - B)
        ) / 4;

        const textureFactor =
          Math.min(texture / 40, 1.8);

        const dependency = (
          L * 0.30 +
          T * 0.30 +
          D * 0.20 +
          current * 0.20
          );

        const instability =
          (dependency - current);

        const blockSignal =
          phase * 6;

        let perturbation = (
          instability * 0.12 +
          blockSignal
        ) * textureFactor * intensity;

        perturbation = Math.max(
          -18,
          Math.min(18, perturbation)
        );

        data[idx + c] = clamp(
          current + perturbation
        );
      }
    }
     }
}
/**
 * Layer 3 — Global Dependency Synchronization
 * ===========================================
 *
 * Purpose:
 * - Create image-wide fragile synchronization
 * - Make crop/resize break global consistency
 * - Amplify instability propagation
 * - Produce stronger forensic degradation
 */
_layerGlobalSynchronization(data, width, height, intensity = 0.42) {

  const BLOCK = 8;

  const blocksX = Math.floor(width / BLOCK);
  const blocksY = Math.floor(height / BLOCK);

  const clamp = (v) => Math.max(0, Math.min(255, v));

  // global phase seed
  const globalSeed = (
    width * 0.013 +
    height * 0.021
  );

  // iterate block grid
  for (let by = 0; by < blocksY; by++) {

    for (let bx = 0; bx < blocksX; bx++) {

      // normalized coordinates
      const nx = bx / blocksX;
      const ny = by / blocksY;

      // global oscillation phase
      const phase = Math.sin(
        (nx * 9.7 + ny * 11.3 + globalSeed)
      );

      // distant synchronization target
      const linkX = (
        bx * 7 + by * 3
      ) % blocksX;

      const linkY = (
        by * 5 + bx * 2
      ) % blocksY;

      // linked block phase
      const linkedPhase = Math.cos(
        (linkX / blocksX) * 8.1 +
        (linkY / blocksY) * 6.9 +
        globalSeed
      );
       // synchronization signal
      const syncSignal = (
        phase * 0.6 +
        linkedPhase * 0.4
      );

      // embed inside 8×8 block
      for (let py = 0; py < BLOCK; py++) {

        for (let px = 0; px < BLOCK; px++) {

          const x = bx * BLOCK + px;
          const y = by * BLOCK + py;

          if (x >= width || y >= height) continue;

          const idx = (y * width + x) * 4;

          // local micro-phase
          const localPhase = Math.sin(
            (px + py) * 0.9 +
            syncSignal * 4
                      );

          for (let c = 0; c < 3; c++) {

            const current = data[idx + c];

            // texture-sensitive modulation
            const neighbor = data[idx - 4] || current;

            const texture = Math.abs(current - neighbor);

            const textureFactor =
              Math.min(texture / 32, 1.5);

            // synchronized perturbation
            let perturbation = (
              syncSignal * 4.5 +
              localPhase * 2.2
            ) * textureFactor * intensity;
            // fragile coordinate sensitivity
            perturbation += (
              ((x ^ y) & 3) - 1.5
            ) * 0.35;

            // clamp perturbation
            perturbation = Math.max(
              -12,
              Math.min(12, perturbation)
            );

            data[idx + c] = clamp(
              current + perturbation
            );
          }
        }
      }
    }
  }
}
/**
 * Layer 4 — Forensic Amplification Engine
 * =======================================
 *
 * Purpose:
 * - Amplify instability visually
 * - Spread corruption around unstable regions
 * - Create forensic artifact collapse
 */
_layerForensicAmplification(data, width, height, intensity = 0.55) {

  const clamp = (v) => Math.max(0, Math.min(255, v));

  // copy original for neighborhood analysis
  const original = new Uint8ClampedArray(data);

  for (let y = 2; y < height - 2; y++) {

    for (let x = 2; x < width - 2; x++) {
      const idx = (y * width + x) * 4;

      // neighboring positions
      const left   = ((y * width + (x - 1)) * 4);
      const right  = ((y * width + (x + 1)) * 4);
      const top    = (((y - 1) * width + x) * 4);
      const bottom = (((y + 1) * width + x) * 4);

      for (let c = 0; c < 3; c++) {

        const current = original[idx + c];

        // edge instability energy
        const instability = (
          Math.abs(current - original[left + c]) +
          Math.abs(current - original[right + c]) +
          Math.abs(current - original[top + c]) +
          Math.abs(current - original[bottom + c])
        ) / 4;
        // unstable regions only
        if (instability < 18) continue;

        // corruption wave
        const wave = Math.sin(
          x * 0.18 +
          y * 0.14 +
          instability * 0.08
        );

        // glitch spread
        let corruption = (
          instability * 0.22 +
          wave * 12
        ) * intensity;

        // directional tearing
        corruption += (
          ((x + y) % 5) - 2
        ) * 1.6;
                // texture scrambling boost
        if ((x ^ y) & 3) {
          corruption *= 1.15;
        }

        // amplify high-instability regions harder
        if (instability > 32) {
          corruption *= 1.35;
        }

        // block-edge tearing effect
        if ((x % 8 === 0) || (y % 8 === 0)) {
          corruption += wave * 8;
        }

        // clamp corruption strength
        corruption = Math.max(
          -38,
          Math.min(38, corruption)
        );

        // apply corruption
        data[idx + c] = clamp(
          current + corruption
        );
        // =====================================================
// BLOCK COLLAPSE PROPAGATION
// =====================================================

// spread instability to nearby region
if (instability > 22) {

  for (let oy = -2; oy <= 2; oy++) {

    for (let ox = -2; ox <= 2; ox++) {

      const nx = x + ox;
      const ny = y + oy;

      if (
        nx < 0 ||
        ny < 0 ||
        nx >= width ||
        ny >= height
      ) continue;

      const nIdx =
        (ny * width + nx) * 4;

      // distance falloff
      const dist =
        Math.sqrt(ox * ox + oy * oy);

      const spread =
        corruption *
        (1 - dist / 4) *
        0.35;

      // regional tearing
      data[nIdx + c] = clamp(
        data[nIdx + c] + spread
      );
    }
  }
}
      }
    }
  }
}
 
  // =========================================================
  // LIGHT FRAGILE TRAPS
  // =========================================================

  _layerFragileTraps(imageData, sensitivity) {

    const { data, width, height } = imageData;

    const amp = 3.5 + sensitivity * 8;

    for (let y = 0; y < height; y += 4) {

      for (let x = 0; x < width; x += 4) {

        if (((x + y) % 13) === 0) {

          const i = (y * width + x) * 4;

          const val = ((x ^ y) & 7) - 3;

          data[i] = this._clamp(
            data[i] + val * amp
          );

          data[i + 2] = this._clamp(
            data[i + 2] + val * amp * 0.8
          );
        }
      }
    }
  }

  // =========================================================
  // LIGHTWEIGHT FGSM
  // =========================================================

  _layerFGSM(imageData, seed, intensity) {

    const { data } = imageData;

    const rng = this._prng(seed);

    // Reduced noise
    const maxDelta = Math.ceil(intensity * 3);

    for (let i = 0; i < data.length; i += 4) {

      const luma =
        data[i] * 0.299 +
        data[i + 1] * 0.587 +
        data[i + 2] * 0.114;

      const sign = luma > 120 ? 1 : -1;

      const d =
        Math.round(
          (rng() * 2 - 1) *
          maxDelta *
          sign
        );

      data[i] = this._clamp(data[i] + d);

      data[i + 1] = this._clamp(data[i + 1] + d * 0.7);

      data[i + 2] = this._clamp(data[i + 2] + d);
    }
  }

  // =========================================================
  // FINGERPRINT
  // =========================================================
_computeFingerprint(imageData) {

  const {
    data,
    width,
    height
  } = imageData;

  let hash = 0;

  const STEP = 16;

  for (let y = 1; y < height - 1; y += STEP) {

    for (let x = 1; x < width - 1; x += STEP) {

      const idx =
        (y * width + x) * 4;

      const right =
        idx + 4;

      const bottom =
        idx + width * 4;

      // luminance
      const lum =
        (
          data[idx] * 0.299 +
          data[idx + 1] * 0.587 +
          data[idx + 2] * 0.114
        );

      const lumR =
        (
          data[right] * 0.299 +
          data[right + 1] * 0.587 +
          data[right + 2] * 0.114
        );

      const lumB =
        (
          data[bottom] * 0.299 +
          data[bottom + 1] * 0.587 +
          data[bottom + 2] * 0.114
        );

      // edge energy
      const edge =
        Math.abs(lum - lumR) +
        Math.abs(lum - lumB);

      hash =
        ((hash << 5) - hash + edge) | 0;
    }
  }

  return Math.abs(hash);
}

  // =========================================================
  // EMBED MARKER
  // =========================================================
_embedMarker(imageData, w, h) {

  const d = imageData.data;

  const STEP = 16;

  for (let y = 0; y < h; y += STEP) {

    for (let x = 0; x < w; x += STEP) {

      const idx =
        (y * w + x) * 4;

      const phase =
        (
          ((x / STEP) | 0) +
          ((y / STEP) | 0)
        ) % 2;

      // JPEG-safe grayscale markers
      const v =
        phase ? 210 : 40;

      d[idx]     = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
    }
  }
}
  // =========================================================
  // VERIFY TAMPER
  // =========================================================

  async verifyTamper(imageFile) {

    return new Promise((resolve) => {

      const img = new Image();

      const url = URL.createObjectURL(imageFile);

      img.onload = () => {

        URL.revokeObjectURL(url);

        this.canvas.width = img.width;
        this.canvas.height = img.height;

        this.ctx.clearRect(
          0,
          0,
          img.width,
          img.height
        );

        this.ctx.drawImage(img, 0, 0);

        const imageData =
          this.ctx.getImageData(
            0,
            0,
            img.width,
            img.height
          );

        const result =
          this._readMarker(
            imageData,
            img.width,
            img.height
          );

        // Corrupt ONLY if tampered
        if (result.status === 'TAMPERED') {

          this._applyStrongCorruption(imageData);

          

          this.canvas.toBlob(blob => {

            result.corruptedBlob = blob;

            resolve(result);

          }, 'image/jpeg', 0.82);

        } else {

          resolve(result);
        }
      };

      img.src = url;
    });
  }

  // =========================================================
  // READ MARKER
  // =========================================================
_readMarker(imageData, w, h) {

  const d = imageData.data;

  const STEP = 16;

  let correct = 0;
  let total = 0;

  for (let y = 0; y < h; y += STEP) {

    for (let x = 0; x < w; x += STEP) {

      const idx =
        (y * w + x) * 4;

      const phase =
  (
    ((x / STEP) | 0) +
    ((y / STEP) | 0)
  ) % 2;
      const target =
  phase ? 210 : 40;

const lum =
  (
    d[idx] +
    d[idx + 1] +
    d[idx + 2]
  ) / 3;

const diff =
  Math.abs(lum - target);
total++;
if (diff < 55) {
  correct++;
}
    }
  }
  const ratio =
    correct / total;

  // ------------------------------------------------
  // UNPROTECTED
  // ------------------------------------------------

  if (ratio < 0.15) {

    return {
      status: 'UNPROTECTED',
      detail:
        'No protection marker detected'
    };
  }

  // ------------------------------------------------
  // CLEAN
  // ------------------------------------------------

  if (ratio > 0.75) {

    return {
      status: 'CLEAN',
      detail:
        '✓ Protection intact'
    };
  }

  // ------------------------------------------------
  // SUSPICIOUS
  // ------------------------------------------------

  if (ratio > 0.45) {

    return {
      status: 'SUSPICIOUS',
      detail:
        '⚠ Minor transformation detected'
    };
  }

  // ------------------------------------------------
  // TAMPERED
  // ------------------------------------------------

  return {
    status: 'TAMPERED',
    detail:
      '⚠ Tampering detected'
  };
}
  // =========================================================
  // STRONG CORRUPTION AFTER TAMPERING
  // =========================================================

  _applyStrongCorruption(imageData) {

    const data = imageData.data;
const width = imageData.width;
const height = imageData.height;

    // Controlled corruption
    for (let i = 0; i < data.length; i += 4) {

      if (Math.random() > 0.7) {

        data[i] = 255;

        data[i + 1] =
          Math.random() * 120;

        data[i + 2] =
          Math.random() * 100;
      }
    }

    // Glitch blocks
    for (let n = 0; n < 250; n++) {

      const x = Math.random() * width | 0;

      const y = Math.random() * height | 0;

      const i = (y * width + x) * 4;

      const v = Math.random() * 255 | 0;

      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  

// =====================================================
// GLITCH STRIPE BANDS
// =====================================================

for (let y = 0; y < height; y += 24) {

  if (Math.random() > 0.65) {

    for (let x = 0; x < width; x++) {

      const idx =
        (y * width + x) * 4;

      data[idx] =
        Math.min(255, data[idx] + 45);

      data[idx + 1] *= 0.72;

      data[idx + 2] *= 0.72;
    }
  }
}

// =====================================================
// STRUCTURAL EDGE TEARING
// =====================================================

for (let y = 0; y < height; y += 16) {

  const shift =
    ((Math.random() * 12) | 0) - 6;

  for (let x = 0; x < width - Math.abs(shift); x++) {

    const src =
      (y * width + x) * 4;

    const dst =
      (y * width + x + shift) * 4;

    if (
      dst < 0 ||
      dst >= data.length
    ) continue;

    data[dst]     = data[src];
    data[dst + 1] = data[src + 1];
    data[dst + 2] = data[src + 2];
  }
}
// render all pixel corruption first
this.ctx.putImageData(imageData, 0, 0);

// =====================================================
// FORENSIC WATERMARK OVERLAY
// =====================================================

const text = "TAMPER DETECTED";

this.ctx.font = "bold 48px Arial";

this.ctx.fillStyle =
  "rgba(255,0,0,0.22)";

this.ctx.textAlign = "center";

// repeated diagonal watermark
for (let y = 80; y < height; y += 180) {

  this.ctx.save();

  this.ctx.translate(width / 2, y);

  this.ctx.rotate(-0.35);

  this.ctx.fillText(
    text,
    0,
    0
  );

  this.ctx.restore();
}
  }
  // =========================================================
  // HELPERS
  // =========================================================

  _scaledDims(w, h) {

    if (w <= MAX_DIM && h <= MAX_DIM) {

      return { w, h };
    }

    const r =
      MAX_DIM / Math.max(w, h);

    return {
      w: Math.round(w * r),
      h: Math.round(h * r)
    };
  }

  _clamp(v) {

    return Math.max(
      0,
      Math.min(255, v)
    );
  }

  _prng(seed) {

    let s = seed >>> 0;

    return () => {

      s =
        Math.imul(s, 1664525) +
        1013904223 >>> 0;

      return s / 0xFFFFFFFF;
    };
  }
}
// =====================================================
// TEMP TEST FUNCTION
// =====================================================

window.testTamper = async function(file) {

  const protector =
    new AdversarialProtector();

  console.log("Running tamper verification...");

  const result =
    await protector.verifyTamper(file);

  console.log(result);

  // show corrupted image if tampered
  if (
    result.status === "TAMPERED" &&
    result.corruptedBlob
  ) {

    const url =
      URL.createObjectURL(
        result.corruptedBlob
      );

    // open corrupted result
    window.open(url);

  } else {

    console.log(
      "Image appears clean"
    );
  }
};
window.AdversarialProtector = AdversarialProtector;