// Small shared helpers.

/** Join class names, skipping falsy values. */
export const cn = (...parts) => parts.filter(Boolean).join(' ');

/** 187 -> "3:07", 3725 -> "1:02:05". */
export function formatTime(totalSeconds) {
  let sec = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Fisher-Yates shuffle. If `firstId` is given it is moved to the front. */
export function shuffled(ids, firstId) {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (firstId !== undefined) {
    const at = arr.indexOf(firstId);
    if (at > 0) {
      arr.splice(at, 1);
      arr.unshift(firstId);
    }
  }
  return arr;
}

// ---- tiny localStorage wrappers (never throw: private mode / quota) ----------

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const PREFS_KEY = 'tuneshelf:prefs:v1';
export const loadPrefs = () => readJSON(PREFS_KEY, {});
export const savePrefs = (prefs) => writeJSON(PREFS_KEY, prefs);

/**
 * Build a tiny silent WAV and return a blob URL. We loop it in a hidden <audio>
 * element while music plays so the browser has a "real" media element in the top
 * page to attach lock-screen / media-key controls to (the YouTube player lives in a
 * cross-origin iframe, whose media session we can't control). Best-effort trick.
 */
export function makeSilentWavUrl() {
  const sampleRate = 8000;
  const samples = sampleRate; // 1 second
  const buffer = new ArrayBuffer(44 + samples);
  const v = new DataView(buffer);
  const str = (off, s) => [...s].forEach((c, i) => v.setUint8(off + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true); // PCM chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate, true); // byte rate (8-bit mono)
  v.setUint16(32, 1, true); // block align
  v.setUint16(34, 8, true); // bits per sample
  str(36, 'data');
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128); // 128 = silence for 8-bit PCM
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}
