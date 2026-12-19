import { Heart, Pause, Play } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { cn, formatTime } from '../lib/utils.js';
import Cover from './Cover.jsx';
import SongMenu from './SongMenu.jsx';
import Visualizer from './Visualizer.jsx';

/** Grid tile. `onPlay` starts playback with the surrounding list as the queue. */
export function SongCard({ song, onPlay, playlistId }) {
  const p = usePlayer();
  const { toggleFavorite } = useLibrary();
  const active = p.current?.id === song.id;
  const playing = active && p.isPlaying;

  return (
    <article className={cn('group surface relative rounded-2xl p-3 transition hover:-translate-y-0.5', active && 'ring-2 ring-[color:var(--accent)]')}>
      <div className="relative">
        <Cover song={song} className="w-full rounded-xl" />
        {/* Play overlay: always visible on touch, on hover/focus for mouse */}
        <button
          type="button"
          onClick={onPlay}
          aria-label={`${playing ? 'Pause' : 'Play'} ${song.title}`}
          className="absolute inset-0 flex items-end justify-end rounded-xl p-2 focus-visible:opacity-100"
        >
          <span
            className={cn(
              'btn-accent flex h-11 w-11 items-center justify-center rounded-full shadow-lg transition',
              active ? 'opacity-100' : 'opacity-100 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100',
            )}
          >
            {playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="h-5 w-5 translate-x-px" fill="currentColor" />}
          </span>
        </button>
        {active && (
          <div className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-1">
            <Visualizer playing={p.isPlaying} bars={4} className="h-3" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 className={cn('truncate text-sm font-bold', active && 'accent')} title={song.title}>{song.title}</h3>
          <p className="truncate text-xs muted" title={song.artist || song.channel}>{song.artist || song.channel}</p>
          <p className="mt-0.5 text-xs tabular-nums muted">{song.duration ? formatTime(song.duration) : ' '}</p>
        </div>
        <button
          type="button"
          onClick={() => toggleFavorite(song.id)}
          aria-pressed={song.favorite}
          aria-label={song.favorite ? `Remove ${song.title} from favorites` : `Add ${song.title} to favorites`}
          className="icon-btn h-9 w-9"
        >
          <Heart className={cn('h-5 w-5', song.favorite && 'accent')} fill={song.favorite ? 'currentColor' : 'none'} />
        </button>
        <SongMenu song={song} playlistId={playlistId} />
      </div>
    </article>
  );
}

/** Compact list row. */
export function SongRow({ song, index, onPlay, playlistId }) {
  const p = usePlayer();
  const { toggleFavorite } = useLibrary();
  const active = p.current?.id === song.id;
  const playing = active && p.isPlaying;

  return (
    <li className={cn('group flex items-center gap-3 rounded-xl p-2 transition surface-hover', active && 'bg-white/10')}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={`${playing ? 'Pause' : 'Play'} ${song.title}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
      >
        <span className="relative hidden w-6 text-center text-sm tabular-nums muted sm:block">
          {active ? <Visualizer playing={p.isPlaying} bars={3} className="h-4 justify-center" /> : index + 1}
        </span>
        <span className="relative shrink-0">
          <Cover song={song} className="h-12 w-12 rounded-lg" />
          <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
            {playing ? <Pause className="h-5 w-5 text-white" fill="currentColor" /> : <Play className="h-5 w-5 text-white" fill="currentColor" />}
          </span>
        </span>
        <span className="min-w-0">
          <span className={cn('block truncate text-sm font-semibold', active && 'accent')}>{song.title}</span>
          <span className="block truncate text-xs muted">{song.artist || song.channel}</span>
        </span>
      </button>
      <span className="hidden w-14 text-right text-xs tabular-nums muted sm:block">{song.duration ? formatTime(song.duration) : ''}</span>
      <button
        type="button"
        onClick={() => toggleFavorite(song.id)}
        aria-pressed={song.favorite}
        aria-label={song.favorite ? `Remove ${song.title} from favorites` : `Add ${song.title} to favorites`}
        className="icon-btn h-9 w-9"
      >
        <Heart className={cn('h-5 w-5', song.favorite && 'accent')} fill={song.favorite ? 'currentColor' : 'none'} />
      </button>
      <SongMenu song={song} playlistId={playlistId} />
    </li>
  );
}
