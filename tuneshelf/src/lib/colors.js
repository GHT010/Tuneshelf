// Colour utilities + the per-song theme generator.
//
//  1. extractPalette(img)  -> { dominant, accent } sampled from the cover on a small canvas
//  2. buildTheme(colors, override) -> a map of CSS custom properties (--bg-from, --accent, ...)
//  3. applyTheme(vars)     -> writes them onto <html>; CSS @property transitions do the animation

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// ---- conversions ---------------------------------------------------------------

export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

export function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export const hslToHex = (h, s, l) => rgbToHex(...hslToRgb(h, clamp(s, 0, 1), clamp(l, 0, 1)));
export const hexToHsl = (hex) => rgbToHsl(...hexToRgb(hex));

// ---- contrast (WCAG) -----------------------------------------------------------

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

/** Nudge `fg` lighter/darker (keeping its hue) until it reaches `min` contrast on `bg`. */
export function ensureContrast(fg, bg, min = 3) {
  const { h, s, l: l0 } = hexToHsl(fg);
  const lighten = luminance(bg) < 0.5;
  let l = l0;
  let out = fg;
  for (let i = 0; i < 40 && contrast(out, bg) < min; i++) {
    l = clamp(l + (lighten ? 0.03 : -0.03), 0, 1);
    out = hslToHex(h, s, l);
  }
  return out;
}

/** Near-white or near-black, whichever reads better on `bg`. */
export function pickText(bg) {
  const light = '#f7f7fa';
  const dark = '#0f0f14';
  return contrast(light, bg) >= contrast(dark, bg) ? light : dark;
}

// ---- palette extraction --------------------------------------------------------

const DEFAULT_COLORS = { dominant: '#3b2f8f', accent: '#8b7cf6' };

/** Deterministic pleasant palette for when pixels can't be read (e.g. CORS-tainted canvas). */
export function fallbackPalette(seed = 'default') {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const hue = hash % 360;
  return { dominant: hslToHex(hue, 0.55, 0.4), accent: hslToHex(hue + 40, 0.85, 0.62) };
}

/**
 * Sample the centre square of an image on a 48x48 canvas, bucket pixels into a 4096-bin
 * colour histogram, then pick:
 *   dominant = the popular colour (penalising near-black/near-white)
 *   accent   = a vivid colour whose hue differs from the dominant one
 * Returns null if the canvas is tainted and can't be read.
 */
export function extractPalette(img) {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const side = Math.min(w, h);
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);

  let data;
  try {
    data = ctx.getImageData(0, 0, size, size).data;
  } catch {
    return null; // SecurityError: image served without CORS headers
  }

  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let e = bins.get(key);
    if (!e) {
      e = { n: 0, r: 0, g: 0, b: 0 };
      bins.set(key, e);
    }
    e.n++;
    e.r += r;
    e.g += g;
    e.b += b;
  }

  const colors = [...bins.values()].map((e) => {
    const r = e.r / e.n;
    const g = e.g / e.n;
    const b = e.b / e.n;
    return { n: e.n, ...rgbToHsl(r, g, b), hex: rgbToHex(r, g, b) };
  });
  if (!colors.length) return null;

  const dominant = colors.reduce(
    (best, c) => {
      const edgePenalty = c.l < 0.1 || c.l > 0.92 ? 0.25 : 1;
      const score = c.n * (0.5 + c.s) * edgePenalty;
      return score > best.score ? { score, c } : best;
    },
    { score: -1, c: null },
  ).c;

  let accent = null;
  let bestScore = 0;
  for (const c of colors) {
    if (c.s < 0.3 || c.l < 0.2 || c.l > 0.85) continue;
    const diff = Math.abs(c.h - dominant.h);
    const hueDistance = Math.min(diff, 360 - diff);
    const spread = hueDistance >= 35 ? 1 : 0.35 + hueDistance / 60;
    const score = Math.sqrt(c.n) * c.s * spread;
    if (score > bestScore) {
      bestScore = score;
      accent = c;
    }
  }
  if (!accent) accent = { h: dominant.h + 35, s: Math.max(dominant.s, 0.7), l: 0.62 };

  return {
    dominant: dominant.hex,
    accent: hslToHex(accent.h, Math.max(accent.s, 0.55), clamp(accent.l, 0.5, 0.7)),
  };
}

// ---- image loading helpers -----------------------------------------------------

export function loadImage(src, cors = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = src;
  });
}

/** Palette for a cover URL / data URL, never throws. */
export async function analyzeCover(src, seed = 'default') {
  try {
    const img = await loadImage(src, true);
    return extractPalette(img) ?? fallbackPalette(seed);
  } catch {
    return fallbackPalette(seed);
  }
}

/** Center-crop an uploaded image file to a square JPEG data URL (keeps storage small). */
export async function squareCropFromFile(file, size = 400) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.82); // ~30-50 KB, keeps localStorage / DB rows small
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// ---- theme generation ----------------------------------------------------------

export const THEME_STYLES = [
  { id: 'auto', label: 'Auto', hint: 'Tinted from the cover' },
  { id: 'neon', label: 'Neon', hint: 'Deep black, glowing accent' },
  { id: 'minimal', label: 'Minimal', hint: 'Flat and quiet' },
  { id: 'vintage', label: 'Vintage', hint: 'Warm sepia tones' },
  { id: 'dark', label: 'Dark', hint: 'Neutral dark, cover accent' },
];

/**
 * @param {{dominant:string, accent:string}|null} colors  palette extracted from the cover
 * @param {{style?:string, bg?:string, accent?:string}} override  user choices
 * @returns {Record<string,string>} CSS custom properties
 */
export function buildTheme(colors, override = {}) {
  const style = override.style || 'auto';
  const base = colors || DEFAULT_COLORS;
  const dom = hexToHsl(override.bg || base.dominant);
  const acc = hexToHsl(override.accent || base.accent);

  let from;
  let to;
  let accent;
  let accent2;
  let glow = '30%';
  let text = null;

  switch (style) {
    case 'neon':
      from = hslToHex(dom.h, 0.7, 0.07);
      to = hslToHex(acc.h + 20, 0.8, 0.03);
      accent = hslToHex(acc.h, 1, 0.62);
      accent2 = hslToHex(acc.h + 150, 1, 0.62);
      glow = '65%';
      break;
    case 'minimal':
      from = hslToHex(dom.h, 0.08, 0.09);
      to = hslToHex(dom.h, 0.08, 0.05);
      accent = hslToHex(acc.h, clamp(acc.s, 0.3, 0.65), 0.72);
      accent2 = accent;
      glow = '0%';
      break;
    case 'vintage':
      from = hslToHex(32, 0.28, 0.14);
      to = hslToHex(22, 0.32, 0.08);
      accent = hslToHex(28 + (acc.h % 40), 0.6, 0.62);
      accent2 = hslToHex(48, 0.55, 0.7);
      text = '#f3e7d3';
      glow = '12%';
      break;
    case 'dark':
      from = hslToHex(dom.h, 0.06, 0.11);
      to = hslToHex(dom.h, 0.06, 0.05);
      accent = hslToHex(acc.h, Math.max(acc.s, 0.6), 0.66);
      accent2 = hslToHex(acc.h + 40, 0.6, 0.7);
      glow = '15%';
      break;
    default: // auto
      from = hslToHex(dom.h, clamp(dom.s, 0.25, 0.7), 0.2);
      to = hslToHex(dom.h + 18, clamp(dom.s * 0.8, 0.2, 0.55), 0.07);
      accent = hslToHex(acc.h, Math.max(acc.s, 0.65), clamp(acc.l, 0.55, 0.72));
      accent2 = hslToHex(dom.h + 25, 0.75, 0.68);
      glow = '35%';
  }

  // Manual colour picks win over the style's generated values.
  if (override.bg) {
    from = override.bg;
    // Dark picks fade to near-black; light picks only fade a little so they stay light.
    to = mix(override.bg, '#000000', luminance(override.bg) > 0.5 ? 0.12 : 0.55);
  }
  if (override.accent) accent = override.accent;

  // Keep everything readable. The gradient has a light end and a dark end, so contrast
  // is checked against whichever end is hardest for the chosen text colour.
  const mid = mix(from, to, 0.5);
  const textColor = text && contrast(text, mid) >= 4.5 ? text : pickText(mid);
  const lightText = luminance(textColor) > 0.5;
  const worst = luminance(from) > luminance(to) === lightText ? from : to;
  accent = ensureContrast(accent, worst, 3);
  accent2 = ensureContrast(accent2, worst, 3);
  const muted = ensureContrast(mix(textColor, mid, 0.38), worst, 4.5);

  return {
    '--bg-from': from,
    '--bg-to': to,
    '--accent': accent,
    '--accent-2': accent2,
    '--text': textColor,
    '--muted': muted,
    '--on-accent': pickText(accent),
    '--glow': glow,
  };
}

export const DEFAULT_THEME = buildTheme(null, { style: 'auto' });

/** Write theme variables to <html>. The CSS @property rules animate the change. */
export function applyTheme(vars) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--bg-from']);
}
