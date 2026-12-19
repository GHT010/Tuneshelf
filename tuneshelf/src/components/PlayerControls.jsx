import { Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import IconButton from './IconButton.jsx';

/** Shuffle / previous / play-pause / next / repeat. Shared by the bar and Now Playing. */
export default function PlayerControls({ size = 'md', showExtras = true }) {
  const p = usePlayer();
  const big = size === 'lg';
  const repeatLabel = { off: 'Repeat: off', all: 'Repeat: all songs', one: 'Repeat: this song' }[p.repeat];

  return (
    <div className={`flex items-center ${big ? 'gap-2 sm:gap-4' : 'gap-1 md:gap-2'}`}>
      {showExtras && (
        <IconButton label={p.shuffle ? 'Shuffle: on' : 'Shuffle: off'} pressed={p.shuffle} onClick={p.toggleShuffle}>
          <Shuffle className="h-5 w-5" />
        </IconButton>
      )}
      <IconButton label="Previous song" onClick={p.prev} className={big ? 'h-12 w-12' : ''}>
        <SkipBack className={big ? 'h-7 w-7' : 'h-5 w-5'} fill="currentColor" />
      </IconButton>
      <button
        type="button"
        onClick={p.togglePlay}
        aria-label={p.isPlaying ? 'Pause' : 'Play'}
        title={p.isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        className={`btn-accent glow inline-flex shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
          big ? 'h-16 w-16' : 'h-11 w-11'
        }`}
      >
        {p.buffering && p.isPlaying ? (
          <Loader2 className={`${big ? 'h-8 w-8' : 'h-5 w-5'} animate-spin`} />
        ) : p.isPlaying ? (
          <Pause className={big ? 'h-8 w-8' : 'h-5 w-5'} fill="currentColor" />
        ) : (
          <Play className={`${big ? 'h-8 w-8' : 'h-5 w-5'} translate-x-px`} fill="currentColor" />
        )}
      </button>
      <IconButton label="Next song" onClick={p.next} className={big ? 'h-12 w-12' : ''}>
        <SkipForward className={big ? 'h-7 w-7' : 'h-5 w-5'} fill="currentColor" />
      </IconButton>
      {showExtras && (
        <IconButton label={repeatLabel} pressed={p.repeat !== 'off'} onClick={p.cycleRepeat}>
          {p.repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
        </IconButton>
      )}
    </div>
  );
}
