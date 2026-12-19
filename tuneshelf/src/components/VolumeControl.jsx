import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import IconButton from './IconButton.jsx';
import Slider from './Slider.jsx';

export default function VolumeControl({ className = '' }) {
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const shown = muted ? 0 : volume;
  const Icon = shown === 0 ? VolumeX : shown < 50 ? Volume1 : Volume2;
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <IconButton label={muted ? 'Unmute (M)' : 'Mute (M)'} onClick={toggleMute}>
        <Icon className="h-5 w-5" />
      </IconButton>
      <Slider label="Volume" value={shown} max={100} valueText={`${shown}%`} onChange={setVolume} className="w-24" />
    </div>
  );
}
