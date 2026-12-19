import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLibrary } from './LibraryContext.jsx';
import { useToast } from './ToastContext.jsx';
import { loadYouTubeApi } from '../lib/youtube.js';
import { loadPrefs, makeSilentWavUrl, savePrefs, shuffled } from '../lib/utils.js';

// The player engine.
//
// Audio comes from the official YouTube IFrame Player API: one persistent player lives in
// <PlayerProvider>, which sits above every view, so playback never stops when you navigate.
// The iframe is kept off-screen by default and can be shown inside the Now Playing view.
// All controls (play, seek, volume...) are our own UI calling the player's JS API.
//
// Two contexts: `usePlayer()` for state/actions and `usePlayerTime()` for the ticking
// position, so the seek bar updating 4x/second doesn't re-render the whole app.

const PlayerCtx = createContext(null);
const TimeCtx = createContext({ time: 0, duration: 0 });
export const usePlayer = () => useContext(PlayerCtx);
export const usePlayerTime = () => useContext(TimeCtx);

const ERROR_TEXT = {
  2: 'the video link looks invalid.',
  5: 'the player hit an error.',
  100: 'the video was removed or is private.',
  101: "the owner doesn't allow it to be embedded.",
  150: "the owner doesn't allow it to be embedded.",
};

export function PlayerProvider({ children }) {
  const { songsById, updateSong } = useLibrary();
  const toast = useToast();
  const prefs = useRef(loadPrefs()).current;

  // ---- state -----------------------------------------------------------------------
  const [queue, setQueue] = useState([]); // song ids in play order
  const [pos, setPos] = useState(-1); // index into queue
  const [isPlaying, setIsPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(prefs.volume ?? 80);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(prefs.shuffle ?? false);
  const [repeat, setRepeat] = useState(prefs.repeat ?? 'off'); // 'off' | 'all' | 'one'
  const [ready, setReady] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [slotEl, setSlotEl] = useState(null);
  const [slotRect, setSlotRect] = useState(null);

  // ---- refs: latest values for use inside long-lived callbacks (YT events, media keys) --
  const wrapRef = useRef(null);
  const playerRef = useRef(null); // set once the player fires onReady
  const pendingRef = useRef(null); // video to load as soon as the player is ready
  const handlersRef = useRef({});
  const queueRef = useRef(queue);
  const posRef = useRef(pos);
  const baseRef = useRef([]); // un-shuffled order of the current "context" (library, playlist...)
  const songsRef = useRef(songsById);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  const playingRef = useRef(isPlaying);
  const errorStreak = useRef(0);
  const durationSaved = useRef(new Set());
  const anchorRef = useRef(null);
  queueRef.current = queue;
  posRef.current = pos;
  songsRef.current = songsById;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  playingRef.current = isPlaying;

  const current = songsById.get(queue[pos]) ?? null;

  // ---- create the YouTube player once -----------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let player = null;

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !wrapRef.current) return;
        // YT.Player *replaces* its target element, so give it a throw-away div that React
        // doesn't manage.
        const target = document.createElement('div');
        wrapRef.current.appendChild(target);
        player = new YT.Player(target, {
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1, // don't force fullscreen on iPhone
            controls: 0, // we draw our own controls
            disablekb: 1, // we handle keyboard shortcuts ourselves
            fs: 0,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              playerRef.current = e.target;
              setReady(true);
              if (pendingRef.current) {
                e.target.loadVideoById({ videoId: pendingRef.current });
                pendingRef.current = null;
              }
            },
            onStateChange: (e) => handlersRef.current.onState?.(e),
            onError: (e) => handlersRef.current.onError?.(e),
          },
        });
      })
      .catch((err) => !cancelled && setApiError(err.message));

    return () => {
      cancelled = true;
      playerRef.current = null;
      setReady(false);
      try {
        player?.destroy();
      } catch {
        /* player may not be initialised yet */
      }
    };
  }, []);

  // ---- core actions ------------------------------------------------------------------

  const commit = useCallback((order, index) => {
    queueRef.current = order;
    posRef.current = index;
    setQueue(order);
    setPos(index);
  }, []);

  const loadVideo = useCallback((videoId) => {
    const p = playerRef.current;
    if (p) p.loadVideoById({ videoId, startSeconds: 0 });
    else pendingRef.current = videoId; // API still loading: start as soon as it's ready
  }, []);

  /** Start playing queue[index]. */
  const startAt = useCallback(
    (index, order = queueRef.current) => {
      const song = songsRef.current.get(order[index]);
      if (!song) return;
      commit(order, index);
      setTime(0);
      setDuration(song.duration || 0);
      setIsPlaying(true);
      setBuffering(true);
      loadVideo(song.videoId);
    },
    [commit, loadVideo],
  );

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p || posRef.current < 0) return;
    if (playingRef.current) {
      p.pauseVideo();
      setIsPlaying(false);
    } else {
      p.playVideo();
      setIsPlaying(true);
    }
  }, []);

  /** Play a song within a list (the list becomes the queue). Clicking the current song toggles. */
  const playSong = useCallback(
    (songId, contextIds) => {
      if (queueRef.current[posRef.current] === songId && playerRef.current) {
        togglePlay();
        return;
      }
      const base =
        contextIds && contextIds.includes(songId) ? contextIds.filter((id) => songsRef.current.has(id)) : [songId];
      baseRef.current = base;
      const order = shuffleRef.current ? shuffled(base, songId) : base;
      startAt(order.indexOf(songId), order);
    },
    [startAt, togglePlay],
  );

  /** "Play all" / "Shuffle all" buttons. */
  const playAll = useCallback(
    (ids, { shuffle: wantShuffle } = {}) => {
      const base = ids.filter((id) => songsRef.current.has(id));
      if (!base.length) return;
      baseRef.current = base;
      if (wantShuffle !== undefined) {
        shuffleRef.current = wantShuffle;
        setShuffle(wantShuffle);
      }
      const first = wantShuffle ? base[Math.floor(Math.random() * base.length)] : base[0];
      const order = shuffleRef.current ? shuffled(base, first) : base;
      startAt(order.indexOf(first), order);
    },
    [startAt],
  );

  const stopAtEnd = useCallback(() => {
    const p = playerRef.current;
    try {
      p?.seekTo(0, true);
      p?.pauseVideo();
    } catch {
      /* ignore */
    }
    setIsPlaying(false);
    setTime(0);
  }, []);

  /** manual=true (button/key): wraps around. manual=false (song ended): stops at the end unless repeat-all. */
  const next = useCallback(
    (manual = true) => {
      const q = queueRef.current;
      if (!q.length) return;
      let i = posRef.current + 1;
      if (i >= q.length) {
        if (!manual && repeatRef.current !== 'all') {
          stopAtEnd();
          return;
        }
        i = 0;
      }
      startAt(i);
    },
    [startAt, stopAtEnd],
  );

  const prev = useCallback(() => {
    const p = playerRef.current;
    const q = queueRef.current;
    if (!q.length) return;
    // Like most players: if we're more than 3s in, "previous" restarts the song.
    if (p && (p.getCurrentTime?.() ?? 0) > 3) {
      p.seekTo(0, true);
      setTime(0);
      return;
    }
    let i = posRef.current - 1;
    if (i < 0) {
      if (repeatRef.current === 'all') i = q.length - 1;
      else {
        p?.seekTo(0, true);
        setTime(0);
        return;
      }
    }
    startAt(i);
  }, [startAt]);

  const seek = useCallback((t) => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(t, true);
    setTime(t);
  }, []);

  const seekBy = useCallback(
    (delta) => {
      const p = playerRef.current;
      if (!p) return;
      const dur = p.getDuration?.() || Infinity;
      seek(Math.max(0, Math.min(dur, (p.getCurrentTime?.() || 0) + delta)));
    },
    [seek],
  );

  const setVolume = useCallback((v) => {
    const clamped = Math.max(0, Math.min(100, Math.round(v)));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);
  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const toggleShuffle = useCallback(() => {
    const on = !shuffleRef.current;
    shuffleRef.current = on;
    setShuffle(on);
    const q = queueRef.current;
    if (!q.length) return;
    const curId = q[posRef.current];
    const base = baseRef.current.filter((id) => songsRef.current.has(id));
    const source = base.includes(curId) ? base : q;
    if (on) commit(shuffled(source, curId), 0);
    else commit(source, Math.max(0, source.indexOf(curId)));
  }, [commit]);

  const cycleRepeat = useCallback(() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')), []);

  const jumpTo = useCallback((index) => startAt(index), [startAt]);

  const enqueue = useCallback(
    (id) => {
      if (!queueRef.current.length) {
        playSong(id, [id]);
        return;
      }
      baseRef.current = [...baseRef.current, id];
      commit([...queueRef.current, id], posRef.current);
      toast('Added to queue');
    },
    [commit, playSong, toast],
  );

  const playNext = useCallback(
    (id) => {
      if (!queueRef.current.length) {
        playSong(id, [id]);
        return;
      }
      const q = [...queueRef.current];
      q.splice(posRef.current + 1, 0, id);
      baseRef.current = [...baseRef.current, id];
      commit(q, posRef.current);
      toast('Playing next');
    },
    [commit, playSong, toast],
  );

  const removeFromQueue = useCallback(
    (index) => {
      if (index === posRef.current) return;
      const id = queueRef.current[index];
      const order = queueRef.current.filter((_, i) => i !== index);
      baseRef.current = baseRef.current.filter((x) => x !== id);
      commit(order, index < posRef.current ? posRef.current - 1 : posRef.current);
    },
    [commit],
  );

  // ---- YouTube event handlers (kept in a ref so the player always calls the latest) -----

  const syncDuration = () => {
    const p = playerRef.current;
    const d = p?.getDuration?.();
    if (!d || d <= 0) return;
    setDuration(d);
    // oEmbed has no duration, so persist it the first time we learn it.
    const song = songsRef.current.get(queueRef.current[posRef.current]);
    if (song && !durationSaved.current.has(song.id) && Math.abs((song.duration || 0) - d) > 1) {
      durationSaved.current.add(song.id);
      updateSong(song.id, { duration: Math.round(d) }, { silent: true }).catch(() => {});
    }
  };

  handlersRef.current = {
    onState: (e) => {
      const S = window.YT.PlayerState;
      switch (e.data) {
        case S.PLAYING:
          errorStreak.current = 0;
          setIsPlaying(true);
          setBuffering(false);
          syncDuration();
          break;
        case S.PAUSED:
          setIsPlaying(false);
          setBuffering(false);
          break;
        case S.BUFFERING:
          setBuffering(true);
          break;
        case S.ENDED:
          if (repeatRef.current === 'one') {
            playerRef.current?.seekTo(0, true);
            playerRef.current?.playVideo();
          } else {
            next(false);
          }
          break;
        default:
          break;
      }
    },
    onError: (e) => {
      const song = songsRef.current.get(queueRef.current[posRef.current]);
      toast(`Couldn't play “${song?.title ?? 'this video'}”: ${ERROR_TEXT[e.data] ?? 'unknown error.'}`, 'error');
      errorStreak.current += 1;
      // Skip to the next song, but give up if everything in the queue keeps failing.
      if (queueRef.current.length > 1 && errorStreak.current < queueRef.current.length) {
        setTimeout(() => next(false), 700);
      } else {
        setIsPlaying(false);
        setBuffering(false);
      }
    },
  };

  // ---- position polling (the IFrame API has no timeupdate event) ----------------------
  useEffect(() => {
    if (!isPlaying) return undefined;
    const id = setInterval(() => {
      const p = playerRef.current;
      if (!p?.getCurrentTime) return;
      setTime(p.getCurrentTime());
      const d = p.getDuration?.();
      if (d > 0) setDuration((prevD) => (Math.abs(prevD - d) > 0.5 ? d : prevD));
    }, 250);
    return () => clearInterval(id);
  }, [isPlaying]);

  // ---- volume / mute -------------------------------------------------------------------
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    p.setVolume(volume);
    if (muted) p.mute();
    else p.unMute();
  }, [volume, muted, ready]);

  useEffect(() => {
    savePrefs({ volume, shuffle, repeat });
  }, [volume, shuffle, repeat]);

  // ---- songs deleted from the library while queued -------------------------------------
  useEffect(() => {
    const q = queueRef.current;
    if (!q.length) return;
    const cleaned = q.filter((id) => songsById.has(id));
    if (cleaned.length === q.length) return;

    const curId = q[posRef.current];
    if (songsById.has(curId)) {
      commit(cleaned, cleaned.indexOf(curId));
      return;
    }
    // The current song was deleted: continue with whatever follows it, or stop.
    const survivorsBefore = q.slice(0, posRef.current).filter((id) => songsById.has(id)).length;
    if (survivorsBefore < cleaned.length) {
      const wasPlaying = playingRef.current;
      startAt(survivorsBefore, cleaned);
      if (!wasPlaying) {
        playerRef.current?.pauseVideo?.();
        setIsPlaying(false);
      }
    } else {
      try {
        playerRef.current?.stopVideo?.();
      } catch {
        /* ignore */
      }
      commit([], -1);
      setIsPlaying(false);
      setNowPlayingOpen(false);
    }
  }, [songsById, commit, startAt]);

  // ---- Media Session: lock screen + keyboard media keys --------------------------------
  const actionsRef = useRef({});
  actionsRef.current = {
    play: () => {
      playerRef.current?.playVideo();
      setIsPlaying(true);
    },
    pause: () => {
      playerRef.current?.pauseVideo();
      setIsPlaying(false);
    },
    next: () => next(true),
    prev,
    seek,
    seekBy,
  };

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!current) {
      navigator.mediaSession.metadata = null;
      return;
    }
    const art = current.cover || current.thumbnail;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist || current.channel,
      album: 'Tuneshelf',
      artwork: art ? [{ src: art, sizes: '512x512' }] : [],
    });
  }, [current?.id, current?.title, current?.artist, current?.channel, current?.cover, current?.thumbnail]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return undefined;
    const ms = navigator.mediaSession;
    const set = (action, fn) => {
      try {
        ms.setActionHandler(action, fn);
      } catch {
        /* action not supported in this browser */
      }
    };
    set('play', () => actionsRef.current.play());
    set('pause', () => actionsRef.current.pause());
    set('previoustrack', () => actionsRef.current.prev());
    set('nexttrack', () => actionsRef.current.next());
    set('seekto', (d) => actionsRef.current.seek(d.seekTime));
    set('seekbackward', (d) => actionsRef.current.seekBy(-(d.seekOffset || 10)));
    set('seekforward', (d) => actionsRef.current.seekBy(d.seekOffset || 10));
    return () => ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward', 'seekforward'].forEach((a) => set(a, null));
  }, []);

  const wholeSecond = Math.floor(time);
  useEffect(() => {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!duration || !Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({ duration, position: Math.min(wholeSecond, duration), playbackRate: 1 });
    } catch {
      /* invalid state, ignore */
    }
  }, [wholeSecond, duration]);

  // Silent looping <audio> in the top page so browsers surface media controls for our tab.
  useEffect(() => {
    if (!anchorRef.current) {
      const a = new Audio(makeSilentWavUrl());
      a.loop = true;
      a.volume = 0.01;
      anchorRef.current = a;
    }
    if (isPlaying) anchorRef.current.play().catch(() => {});
    else anchorRef.current.pause();
  }, [isPlaying]);

  // ---- optional visible video, positioned over a slot in the Now Playing view -----------
  useEffect(() => {
    if (!slotEl || !showVideo || !nowPlayingOpen) {
      setSlotRect(null);
      return undefined;
    }
    const update = () => {
      const r = slotEl.getBoundingClientRect();
      setSlotRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(slotEl);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [slotEl, showVideo, nowPlayingOpen]);

  const videoVisible = Boolean(showVideo && nowPlayingOpen && slotRect);
  const wrapStyle = videoVisible
    ? { position: 'fixed', ...slotRect, zIndex: 60, borderRadius: 16, overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,.5)' }
    : { position: 'fixed', left: -10000, top: 0, width: 200, height: 200, opacity: 0, pointerEvents: 'none' };

  // ---- context values ------------------------------------------------------------------
  const value = useMemo(
    () => ({
      current,
      queue,
      pos,
      isPlaying,
      buffering,
      volume,
      muted,
      shuffle,
      repeat,
      ready,
      apiError,
      nowPlayingOpen,
      showVideo,
      playSong,
      playAll,
      togglePlay,
      next: () => next(true),
      prev,
      seek,
      seekBy,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      enqueue,
      playNext,
      removeFromQueue,
      openNowPlaying: () => setNowPlayingOpen(true),
      closeNowPlaying: () => setNowPlayingOpen(false),
      setShowVideo,
      registerVideoSlot: setSlotEl,
    }),
    [
      current, queue, pos, isPlaying, buffering, volume, muted, shuffle, repeat, ready, apiError, nowPlayingOpen,
      showVideo, playSong, playAll, togglePlay, next, prev, seek, seekBy, setVolume, toggleMute, toggleShuffle,
      cycleRepeat, jumpTo, enqueue, playNext, removeFromQueue,
    ],
  );
  const timeValue = useMemo(() => ({ time, duration }), [time, duration]);

  return (
    <PlayerCtx.Provider value={value}>
      <TimeCtx.Provider value={timeValue}>
        {children}
        {/* The single, persistent YouTube player. Off-screen unless "Show video" is on. */}
        <div ref={wrapRef} style={wrapStyle} className="yt-wrap" aria-hidden={!videoVisible} />
      </TimeCtx.Provider>
    </PlayerCtx.Provider>
  );
}
