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

        this._layerStrongCascade(imageData, sensitivity);

        this._layerFragileTraps(imageData, sensitivity);

        // ---------- Fingerprint ----------
        const fp = this._computeFingerprint(imageData);

        this._embedMarker(imageData, w, h, seed, fp);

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

  _layerStrongCascade(imageData, sensitivity) {

    const { data, width, height } = imageData;

    // Reduced strength
    const strength = 3 + sensitivity * 8;

    for (let y = 1; y < height; y++) {

      for (let x = 1; x < width; x++) {

        const i = (y * width + x) * 4;

        const left = i - 4;
        const top = i - width * 4;

        const drift = ((data[left] ^ data[top]) & 15) - 7;

        const amp = drift * strength * 0.08;

        data[i] = this._clamp(data[i] + amp);

        data[i + 1] = this._clamp(data[i + 1] + amp * 0.7);

        data[i + 2] = this._clamp(data[i + 2] + amp * 0.9);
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

    const { data } = imageData;

    let hash = 2166136261;

    // More stable fingerprint sampling
    for (let i = 0; i < data.length; i += 8) {

      hash ^= data[i];

      hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
  }

  // =========================================================
  // EMBED MARKER
  // =========================================================

  _embedMarker(imageData, w, h, seed, fp) {

  const d = imageData.data;

  // Repeat marker pattern across image
  for (let i = 0; i < 400; i += 4) {

    d[i] =
      (d[i] & 0xF0) | 0x0A;

    d[i + 1] =
      (d[i + 1] & 0xF0) | 0x0D;
  }

  // Store fingerprint redundantly
  for (let i = 500; i < 540; i += 4) {

    d[i] = fp & 0xFF;

    d[i + 1] =
      (fp >> 8) & 0xFF;

    d[i + 2] =
      (fp >> 16) & 0xFF;

    d[i + 3] =
      (fp >> 24) & 0xFF;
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

          this.ctx.putImageData(imageData, 0, 0);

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

  _readMarker(imageData) {

  const d = imageData.data;

  let markerHits = 0;

  // Detect repeated marker
  for (let i = 0; i < 400; i += 4) {

    if (
      (d[i] & 0x0F) === 0x0A &&
      (d[i + 1] & 0x0F) === 0x0D
    ) {
      markerHits++;
    }
  }

  // If too few survive
  if (markerHits < 20) {

    return {
      status: 'TAMPERED',
      detail: 'Protection marker destroyed'
    };
  }

  // Recover stored FP
  const storedFP =
    d[500] |
    (d[501] << 8) |
    (d[502] << 16) |
    (d[503] << 24);

  const currentFP =
    this._computeFingerprint(imageData);

  const diff =
    Math.abs(storedFP - currentFP);

  if (diff > 30) {

    return {
      status: 'TAMPERED',
      detail: 'Fingerprint mismatch detected'
    };
  }

  return {
    status: 'CLEAN',
    detail: '✓ Image clean'
  };
}

  // =========================================================
  // STRONG CORRUPTION AFTER TAMPERING
  // =========================================================

  _applyStrongCorruption(imageData) {

    const { data, width, height } = imageData;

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

window.AdversarialProtector = AdversarialProtector;