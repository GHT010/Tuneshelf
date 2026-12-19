// YouTube helpers: link parsing, oEmbed metadata, thumbnails and the IFrame API loader.
// Nothing here downloads or extracts audio - playback always goes through the official
// IFrame Player API (see context/PlayerContext.jsx).

/** Error with a user-friendly message and a machine-readable code. */
export class LinkError extends Error {
  constructor(message, code = 'ERROR') {
    super(message);
    this.name = 'LinkError';
    this.code = code;
  }
}

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

const YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const SHORT_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

/**
 * Turn whatever the user pasted into a video ID.
 * Returns { id } on success or { error } with a readable message.
 * Handles: watch?v=, youtu.be/, music.youtube.com, /embed/, /shorts/, /live/, /v/,
 * links with extra params (&list=, ?si=, &t=) and bare 11-character IDs.
 */
export function parseYouTubeInput(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return { error: 'Paste a YouTube link first.' };
  if (ID_RE.test(text)) return { id: text };

  // Allow "youtube.com/..." and "youtu.be/..." without the protocol.
  const withProtocol = /^(https?:)?\/\//i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(withProtocol.startsWith('//') ? `https:${withProtocol}` : withProtocol);
  } catch {
    return { error: "That doesn't look like a YouTube link." };
  }

  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);
  let id = null;

  if (SHORT_HOSTS.has(host)) {
    id = parts[0] ?? null;
  } else if (YT_HOSTS.has(host)) {
    if (parts[0] === 'watch') {
      id = url.searchParams.get('v');
    } else if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      id = parts[1] ?? null;
    } else if (parts[0] === 'playlist') {
      return { error: "That's a playlist link. Paste a link to a single video." };
    } else if (parts.length === 0 || parts[0] === 'channel' || parts[0]?.startsWith('@')) {
      return { error: "That's a channel or home page link. Paste a link to a single video." };
    }
  } else {
    return { error: "That doesn't look like a YouTube link." };
  }

  if (!id || !ID_RE.test(id)) return { error: "Couldn't find a video ID in that link." };
  return { id };
}

/** Split pasted text (one or many links, separated by spaces/newlines/commas). */
export function extractLinks(text) {
  return String(text ?? '')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

/**
 * Fetch title / channel via YouTube oEmbed (no API key needed, CORS-enabled).
 * oEmbed also doubles as our "can this be embedded?" check:
 *   401 -> the owner disabled embedding, 404 -> video missing or private.
 */
export async function fetchOEmbed(id) {
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl(id))}&format=json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let res;
  try {
    res = await fetch(endpoint, { signal: controller.signal });
  } catch (err) {
    throw new LinkError(
      err.name === 'AbortError'
        ? 'YouTube took too long to answer. Try again.'
        : "Couldn't reach YouTube. Check your connection and try again.",
      'NETWORK',
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401 || res.status === 403) {
    throw new LinkError("The video's owner doesn't allow it to be embedded, so it can't play here.", 'NOT_EMBEDDABLE');
  }
  if (res.status === 404 || res.status === 400) {
    throw new LinkError("That video doesn't exist, is private, or has been removed.", 'NOT_FOUND');
  }
  if (!res.ok) throw new LinkError(`YouTube returned an error (${res.status}). Try again later.`, 'HTTP');

  const data = await res.json();
  return {
    title: String(data.title ?? '').trim() || 'Untitled',
    channel: String(data.author_name ?? '').trim(),
    thumbnail: data.thumbnail_url || '',
  };
}

function probeImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 200); // missing maxres returns a 120x90 placeholder
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

/**
 * Best square-croppable thumbnail. maxresdefault is a clean 16:9 frame but doesn't exist
 * for every video; mqdefault (320x180, also 16:9, no black bars) always does.
 */
export async function bestThumbnail(id) {
  const max = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  if (await probeImage(max)) return max;
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

/**
 * oEmbed has no duration, so read it from a throw-away, off-screen IFrame player that only
 * *cues* the video (it never plays). Resolves with seconds, or 0 if it can't be determined
 * in time - the real duration is then saved the first time the song plays.
 */
export async function probeDuration(id, timeoutMs = 7000) {
  try {
    const YT = await loadYouTubeApi();
    return await new Promise((resolve) => {
      const holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:200px;height:200px;opacity:0;pointer-events:none';
      const target = document.createElement('div');
      holder.appendChild(target);
      document.body.appendChild(holder);

      let player = null;
      let poll = null;
      let done = false;
      const finish = (seconds) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        clearInterval(poll);
        try {
          player?.destroy();
        } catch {
          /* ignore */
        }
        holder.remove();
        resolve(seconds);
      };
      const timer = setTimeout(() => finish(0), timeoutMs);

      player = new YT.Player(target, {
        width: 200,
        height: 200,
        videoId: id,
        playerVars: { controls: 0, playsinline: 1, origin: window.location.origin },
        events: {
          onReady: (e) => {
            poll = setInterval(() => {
              const d = e.target.getDuration?.();
              if (d > 0) finish(Math.round(d));
            }, 300);
          },
          onError: () => finish(0),
        },
      });
    });
  } catch {
    return 0;
  }
}

// ---- IFrame Player API loader ----------------------------------------------------

let apiPromise = null;

/** Load https://www.youtube.com/iframe_api once and resolve with window.YT. */
export function loadYouTubeApi() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      apiPromise = null; // allow a retry
      reject(new Error('Could not load the YouTube player. Are you offline or blocking youtube.com?'));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}
