# AI Adversarial Browser Extension
## Reactive Personal Media Protection System

**Stanley College of Engineering & Technology for Women**
**Mini Project — Cybersecurity / AI Privacy Track**

---

## Project Overview

This Chrome Extension (Manifest V3) automatically intercepts image uploads across
any website — ChatGPT, Gmail, Instagram, LinkedIn, Google Photos, etc. — and
applies multi-layer adversarial pixel perturbation **before** the image leaves
your browser.

The protection is **baked entirely into the image pixels**. No server, no
receiver-side extension, no cloud processing is required. The protected image
behaves normally when viewed untouched, but produces **visible degradation and
artifacts** if the image is:

- Cropped
- Resized / scaled
- Re-compressed (JPEG re-save)
- Screenshotted
- Filtered or edited
- Passed through AI super-resolution or enhancement
- Re-uploaded through a different pipeline

---

## Folder Structure

```
ai-adversarial-extension/
├── manifest.json          ← Manifest V3 config
├── adversarial.js         ← Core protection engine (5 layers)
├── content.js             ← Upload interceptor (injected into every page)
├── background.js          ← Service worker (badge, messaging)
├── popup.html             ← Extension popup UI
├── popup.js               ← Popup controller
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## Setup Instructions

### 1. Download / Clone

Place the entire `ai-adversarial-extension/` folder somewhere on your machine.

### 2. Load into Chrome

1. Open Chrome and navigate to: `chrome://extensions/`
2. Enable **Developer mode** (toggle, top-right corner)
3. Click **"Load unpacked"**
4. Select the `ai-adversarial-extension/` folder
5. The extension icon (shield) appears in your toolbar

### 3. Pin the Extension

Click the Extensions puzzle-piece icon → pin "AI Adversarial Media Protector"

---

## Usage

1. Click the shield icon in your toolbar to open the popup
2. **ADVERSARIAL SHIELD toggle** — ON by default; turns off temporarily
3. **Perturbation Intensity** — controls strength of AI disruption noise
   - Low (10–30%): very subtle, minimal AI confusion
   - Medium (40–60%): balanced (recommended)
   - High (70–100%): maximum confusion, very slight noise visible
4. **Reactive Sensitivity** — controls how violently the image degrades on manipulation
   - Low: gentle artifacts after manipulation
   - High: severe cascading corruption after any transformation
5. Upload any image on any website — the extension intercepts it automatically
6. A green toast notification appears: "✓ Image protected"

---

## Testing Instructions

### Basic Test (Verify Protection Works)

1. Enable the extension, set intensity 60%, sensitivity 70%
2. Go to https://chat.openai.com (or any site with image upload)
3. Upload a JPEG photo using the file picker
4. The toast shows "✓ Image protected"
5. Right-click → "Save As" the uploaded preview thumbnail
6. Open both images side-by-side — they should look nearly identical

### Manipulation Test (Verify Reactive Degradation)

1. **Test 1 — Crop:**
   - Save the protected image from the upload preview
   - Open in MS Paint / GIMP / Photoshop
   - Crop 10% off one edge
   - Re-save as JPEG
   - Notice: color banding, blocking artifacts, noise amplification
   - The cropped version shows noticeably more corruption than the original

2. **Test 2 — JPEG Recompression:**
   - Open protected image
   - Re-save as JPEG at quality 80% (instead of original ~94%)
   - Notice: 8×8 blocking pattern becomes visible (DCT quantization amplification)

3. **Test 3 — Screenshot:**
   - Take a screenshot of the protected image displayed on screen
   - Compare: subtle banding and noise artifacts appear in the screenshot version

4. **Test 4 — Resize:**
   - Open protected image in any editor
   - Resize to 50% then back to 100% (downsample + upsample)
   - Notice: edge fringing, halo artifacts around high-contrast regions

5. **Test 5 — AI Enhancement:**
   - Upload protected image to an AI upscaler (e.g., waifu2x, Real-ESRGAN)
   - The upscaler's interpolation breaks dependency chains → severe artifacts in output

### Visual Demo (for Presentation)

Set **Reactive Sensitivity to 100%** and **Intensity to 80%** for maximum effect:
- Protected image looks clean at full resolution
- Any crop or resize makes visible grid-like corruption appear
- Excellent for live demo — the contrast is striking

---

## How the 5-Layer Protection Works

### Layer 1 — FGSM-Inspired Adversarial Perturbation

Inspired by the Fast Gradient Sign Method (Goodfellow et al., 2014). Instead of
computing actual gradients against a specific model, we use brightness as a proxy
for feature magnitude. Pixels brighter than 128 receive positive-biased
perturbation; darker pixels receive negative-biased perturbation.

This specifically disrupts the low-level feature maps (edges, gradients) that
convolutional neural networks use for image classification and recognition.

**Perturbation magnitude:** ≤ ±20 per channel (at max intensity)
**Visual impact:** Imperceptible noise, like light grain

---

### Layer 2 — Cascading Pixel Dependency Chains ★ (Primary Manipulation Trigger)

This is the core reactive mechanism. Each pixel's perturbation delta is computed
as an XOR-derivative of its LEFT and TOP neighbors:

```
P(x, y) = XOR(P(x-1, y), P(x, y-1)) mod CHAIN_STRENGTH
```

This creates a **hash chain** across the entire image:
- Pixel (100,100) depends on (99,100) and (100,99)
- Which depend on their own left/top neighbors
- And so on back to pixel (1,1)

**Why manipulation breaks it:**

| Manipulation | Effect on Chain |
|---|---|
| Crop | Coordinate origin shifts → all chains start from wrong values → XOR cascade produces incorrect deltas → **amplified artifacts** in cropped area |
| Resize | Interpolation averages neighboring pixels → integer dependencies break → downstream pixels accumulate errors |
| Screenshot | Lossy capture rounds pixel values at chain "link points" → error propagates exponentially through chain |
| Re-encode | JPEG quantization moves boundary pixels to wrong values → chain produces wrong predictions → mismatched correction = visible corruption |

---

### Layer 3 — Pseudo Frequency-Domain (DCT-Style) Noise

JPEG compression divides images into 8×8 pixel blocks and applies a Discrete
Cosine Transform (DCT) to each. We add noise shaped like DCT basis functions
(2D cosine waveforms) to every 8×8 block.

This noise is calibrated to sit **just above the JPEG quantization threshold**:

- First compression: noise survives (just barely)
- Second compression (recompression): quantizer rounds these near-boundary values
  differently → quantization errors double → **8×8 blocking artifacts appear**
- AI upscalers: use convolutional operations that amplify high-frequency
  perturbations → ringing and color fringing appear around edges

---

### Layer 4 — Fragile Diagonal Structure Bands

Thin diagonal bands of alternating pixel adjustments (+delta, -delta, +delta...)
are embedded across the image. Adjacent pixels in the band cancel each other
visually (the human eye averages them).

However, any **spatial transformation** (crop, rotate, warp) shifts the bands
out of alignment. The cancellation is destroyed, and the underlying push-pull
pattern reveals itself as **diagonal stripe artifacts**.

This is similar to a fragile digital watermark — not for identification, but
as a **manipulation trip-wire**.

---

### Layer 5 — Texture-Aware Adversarial Embedding

Uses a Sobel gradient approximation to locate high-texture regions (edges, fine
detail). These regions receive **stronger perturbation** for three reasons:

1. AI models extract features primarily from texture and edge regions
   (per texture hypothesis: Geirhos et al., 2019)
2. Human eyes tolerate slight noise near edges better than in flat areas
3. JPEG compression preserves edge regions more faithfully, so texture-area
   perturbations survive multiple generations of save/load

---

## Architecture Diagram

```
[ User selects image ]
         │
         ▼
[ content.js — input change event (capture phase) ]
         │
         ├── e.stopImmediatePropagation()  ← block page from reading original
         │
         ▼
[ AdversarialProtector.protect() ]
         │
         ├── Layer 1: FGSM-style perturbation
         ├── Layer 2: Cascading dependency chains
         ├── Layer 3: DCT-style frequency noise
         ├── Layer 4: Fragile structure bands
         └── Layer 5: Texture-aware embedding
         │
         ▼
[ Protected File replaces original in DataTransfer ]
         │
         ▼
[ input.dispatchEvent('change') ]  ← page continues normally
         │
         ▼
[ Page uploads PROTECTED image — not the original ]
```

---

## Supported Sites & Interception Points

| Site | Upload Method | Intercepted By |
|---|---|---|
| ChatGPT | File picker | File input + Fetch intercept |
| Gmail | File picker / drag | File input + XHR intercept |
| Instagram | File picker | File input + Fetch intercept |
| LinkedIn | File picker | File input |
| Google Photos | File picker / drag | File input + XHR intercept |
| Twitter/X | File picker | File input + Fetch intercept |
| Any site | FormData via XHR | XHR.send() intercept |
| Any site | FormData via fetch | fetch() intercept |
| SPAs | Dynamically added inputs | MutationObserver |

---

## Technical Notes

### Why Canvas API (not Flask/Python)?

This extension is **completely client-side**. No data ever leaves to a server.
The HTML5 Canvas API gives us direct access to pixel buffers (Uint8ClampedArray)
in JavaScript, allowing the same pixel-level manipulations that Python's NumPy/
PIL would provide, entirely in the browser.

### Why not server-side FGSM?

True FGSM requires backpropagation through a specific classifier model to compute
pixel gradients. That approach:
1. Requires the target model (can't run in browser)
2. Is model-specific (only fools the one model)
3. Needs a server (privacy risk)

Our approach uses **model-agnostic structural perturbation** — it disrupts the
statistical properties all CNN-based classifiers rely on (edge histograms, texture
statistics, frequency distribution), without needing any specific model.

### Why does it survive the first save but break on manipulation?

The perturbation values are chosen to be near JPEG quantization boundaries.
Think of it like this: JPEG quantization is like rounding. We add values that
are right on the boundary — they round correctly the first time. But re-encoding
(from a slightly different starting point due to manipulation) rounds them the
other way, doubling the error.

---

## Team

- **Student 107** — Core adversarial engine, manifest, content script
- **Student 111** — Background worker, popup UI, testing

**Supervisor:** Mrs. T C Swetha Priya
**Institution:** Stanley College of Engineering and Technology for Women

---

*Built with HTML5 Canvas API · Chrome Extension Manifest V3 · Zero external dependencies*
