import { useEffect, useRef } from 'react';
import { ChevronDown, Heart, ListMusic, MonitorPlay, Palette, Pencil, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import Cover from './Cover.jsx';
import IconButton from './IconButton.jsx';
import PlayerControls from './PlayerControls.jsx';
import SeekBar from './SeekBar.jsx';
import VolumeControl from './VolumeControl.jsx';
import Visualizer from './Visualizer.jsx';
import { cn, formatTime } from '../lib/utils.js';

/** Full-screen "Now Playing": big cover, the song's theme, visualizer and the queue. */
export default function NowPlaying() {
  const p = usePlayer();
  const { toggleFavorite } = useLibrary();
  const { openEdit } = useUI();
  const { current } = p;
  const closeRef = useRef(null);
  const activeRowRef = useRef(null);

  // Focus the close button when opening; keep the current queue row in view.
  useEffect(() => {
    if (p.nowPlayingOpen) closeRef.current?.focus();
  }, [p.nowPlayingOpen]);
  useEffect(() => {
    if (p.nowPlayingOpen) activeRowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [p.nowPlayingOpen, p.pos]);

  // Lock page scroll behind the overlay.
  useEffect(() => {
    if (!p.nowPlayingOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [p.nowPlayingOpen]);

  if (!current || !p.nowPlayingOpen) return null;

  return (
    <div
      className="app-bg fixed inset-0 z-50 flex animate-fade-in flex-col overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
    >
      {/* soft glow behind everything, in the theme accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 28%, color-mix(in srgb, var(--accent) var(--glow), transparent), transparent 70%)',
        }}
      />

      <header className="relative flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] md:px-8">
        <IconButton ref={closeRef} label="Close Now Playing (Esc)" onClick={p.closeNowPlaying}>
          <ChevronDown className="h-6 w-6" />
        </IconButton>
        <span className="text-xs font-semibold uppercase tracking-widest muted">Now playing</span>
        <div className="flex">
          <IconButton label="Edit song and theme" onClick={() => openEdit(current.id)}>
            <Palette className="h-5 w-5" />
          </IconButton>
        </div>
      </header>

      <main className="relative mx-auto grid w-full max-w-6xl flex-1 gap-8 px-5 py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12 lg:px-10 lg:py-10">
        {/* Left: art + info + controls */}
        <section className="mx-auto flex w-full max-w-md flex-col items-center gap-6 lg:max-w-none">
          {/* The cover, or - when "Show video" is on - the YouTube player parked over this slot. */}
          <div
            ref={p.registerVideoSlot}
            className={cn(
              'glow w-full overflow-hidden rounded-3xl transition-[box-shadow]',
              p.showVideo ? 'aspect-video max-w-[min(100%,34rem)]' : 'aspect-square max-w-[min(100%,26rem)]',
            )}
          >
            {!p.showVideo && (
              <Cover
                song={current}
                className={cn('h-full w-full rounded-3xl transition-transform duration-700', p.isPlaying ? 'scale-100' : 'scale-[0.94]')}
              />
            )}
          </div>

          <div className="w-full text-center">
            <h1 className="text-2xl font-extrabold leading-tight md:text-3xl">{current.title}</h1>
            <p className="mt-1 text-base muted">{current.artist || current.channel}</p>
          </div>

          <Visualizer playing={p.isPlaying} bars={32} className="h-10 w-full max-w-xs justify-center" />

          <div className="flex w-full flex-col gap-3">
            <SeekBar />
            <div className="flex justify-center">
              <PlayerControls size="lg" />
            </div>
            <div className="flex items-center justify-between">
              <VolumeControl />
              <div className="flex items-center">
                <IconButton
                  label={current.favorite ? 'Remove from favorites' : 'Add to favorites'}
                  pressed={current.favorite}
                  onClick={() => toggleFavorite(current.id)}
                >
                  <Heart className="h-5 w-5" fill={current.favorite ? 'currentColor' : 'none'} />
                </IconButton>
                <IconButton label="Edit song" onClick={() => openEdit(current.id)}>
                  <Pencil className="h-5 w-5" />
                </IconButton>
                <IconButton
                  label={p.showVideo ? 'Hide video' : 'Show video'}
                  pressed={p.showVideo}
                  onClick={() => p.setShowVideo(!p.showVideo)}
                >
                  <MonitorPlay className="h-5 w-5" />
                </IconButton>
              </div>
            </div>
          </div>
        </section>

        {/* Right: the queue */}
        <section className="flex min-h-0 flex-col" aria-label="Queue">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
            <ListMusic className="h-5 w-5 accent" /> Queue
            <span className="text-sm font-medium muted">{p.queue.length} songs</span>
          </h2>
          <QueueList p={p} activeRowRef={activeRowRef} />
        </section>
      </main>
    </div>
  );
}

function QueueList({ p, activeRowRef }) {
  const { songsById } = useLibrary();
  return (
    <ol className="surface max-h-[60vh] divide-y divide-white/5 overflow-y-auto rounded-2xl lg:max-h-[calc(100vh-11rem)]">
      {p.queue.map((id, i) => {
        const song = songsById.get(id);
        if (!song) return null;
        const active = i === p.pos;
        return (
          <li
            key={`${id}-${i}`}
            ref={active ? activeRowRef : null}
            className={cn('group flex items-center gap-3 p-2.5', active && 'bg-white/10')}
          >
            <button
              type="button"
              onClick={() => p.jumpTo(i)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
              aria-label={`Play ${song.title}`}
              aria-current={active ? 'true' : undefined}
            >
              <span className="w-5 text-center text-xs tabular-nums muted">
                {active ? <Visualizer playing={p.isPlaying} bars={3} className="h-4 justify-center" /> : i + 1}
              </span>
              <Cover song={song} className="h-10 w-10 shrink-0 rounded-md" />
              <span className="min-w-0">
                <span className={cn('block truncate text-sm font-semibold', active && 'accent')}>{song.title}</span>
                <span className="block truncate text-xs muted">{song.artist || song.channel}</span>
              </span>
            </button>
            <span className="hidden text-xs tabular-nums muted sm:block">{song.duration ? formatTime(song.duration) : ''}</span>
            {!active && (
              <IconButton
                label={`Remove ${song.title} from queue`}
                className="h-8 w-8 opacity-60 hover:opacity-100 focus-visible:opacity-100"
                onClick={() => p.removeFromQueue(i)}
              >
                <X className="h-4 w-4" />
              </IconButton>
            )}
          </li>
        );
      })}
    </ol>
  );
}
