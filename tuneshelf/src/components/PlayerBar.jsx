import { ChevronUp, Repeat as RepeatIcon, Repeat1 as Repeat1Icon, Shuffle as ShuffleIcon } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import Cover from './Cover.jsx';
import PlayerControls from './PlayerControls.jsx';
import SeekBar from './SeekBar.jsx';
import VolumeControl from './VolumeControl.jsx';
import Visualizer from './Visualizer.jsx';
import IconButton from './IconButton.jsx';

/**
 * Persistent bottom player bar. It lives in App above the routed views, so it (and the music)
 * keeps going while you move between Library / Favorites / Playlists / Settings.
 */
export default function PlayerBar() {
  const p = usePlayer();
  const { current } = p;
  if (!current) return null;

  return (
    <div
      className="bar animate-slide-up rounded-t-2xl px-3 pb-2 pt-2 md:px-5 md:pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      role="region"
      aria-label="Player"
    >
      {/* Mobile: thin seek bar on top */}
      <div className="md:hidden">
        <SeekBar className="[&>span]:hidden" />
      </div>

      <div className="grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
        {/* Song info: tapping opens Now Playing */}
        <button
          type="button"
          onClick={p.openNowPlaying}
          className="group flex min-w-0 items-center gap-3 rounded-xl p-1 text-left"
          aria-label={`Open Now Playing: ${current.title}`}
        >
          <Cover song={current} className="h-12 w-12 shrink-0 rounded-lg md:h-14 md:w-14" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{current.title}</span>
            <span className="block truncate text-xs muted">{current.artist || current.channel}</span>
          </span>
          <Visualizer playing={p.isPlaying} bars={5} className="hidden h-5 shrink-0 sm:flex" />
        </button>

        {/* Controls + desktop seek bar */}
        <div className="flex flex-col items-center gap-1">
          <PlayerControls showExtras={false} />
          <div className="hidden w-full max-w-xl md:block">
            <SeekBar />
          </div>
        </div>

        {/* Desktop extras */}
        <div className="hidden items-center justify-end gap-1 md:flex">
          <PlayerControlsExtras />
          <VolumeControl />
          <IconButton label="Open Now Playing (N)" onClick={p.openNowPlaying}>
            <ChevronUp className="h-5 w-5" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

/** Shuffle + repeat buttons for the desktop bar. */
function PlayerControlsExtras() {
  const p = usePlayer();
  return (
    <>
      <IconButton label={p.shuffle ? 'Shuffle: on (S)' : 'Shuffle: off (S)'} pressed={p.shuffle} onClick={p.toggleShuffle}>
        <ShuffleIcon />
      </IconButton>
      <IconButton
        label={{ off: 'Repeat: off (R)', all: 'Repeat: all (R)', one: 'Repeat: this song (R)' }[p.repeat]}
        pressed={p.repeat !== 'off'}
        onClick={p.cycleRepeat}
      >
        {p.repeat === 'one' ? <Repeat1Icon /> : <RepeatIcon />}
      </IconButton>
    </>
  );
}
