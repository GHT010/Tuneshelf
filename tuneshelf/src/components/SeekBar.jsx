import { useState } from 'react';
import { usePlayer, usePlayerTime } from '../context/PlayerContext.jsx';
import { formatTime } from '../lib/utils.js';
import Slider from './Slider.jsx';

/**
 * Seek slider with elapsed / total time. While dragging we show the dragged value and only
 * seek the player on release, so the 4Hz position updates don't fight the user's thumb.
 */
export default function SeekBar({ className = '' }) {
  const { seek } = usePlayer();
  const { time, duration } = usePlayerTime();
  const [drag, setDrag] = useState(null);
  const shown = drag ?? time;

  const commit = () => {
    if (drag !== null) {
      seek(drag);
      setDrag(null);
    }
  };

  return (
    <div className={`flex w-full items-center gap-3 text-xs tabular-nums ${className}`}>
      <span className="w-11 text-right muted">{formatTime(shown)}</span>
      <Slider
        label="Seek"
        value={Math.min(shown, duration || shown)}
        max={duration || 1}
        step={0.5}
        valueText={`${formatTime(shown)} of ${formatTime(duration)}`}
        onChange={setDrag}
        onCommit={commit}
      />
      <span className="w-11 muted">{duration ? formatTime(duration) : '–:––'}</span>
    </div>
  );
}
