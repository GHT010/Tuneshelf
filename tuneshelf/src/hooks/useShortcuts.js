import { useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';

/**
 * Global keyboard shortcuts (ignored while typing in a field):
 *   Space  play/pause          ←/→  seek -5s / +5s      Shift+←/→  previous / next
 *   ↑/↓    volume ±5           M    mute                S  shuffle   R  repeat   N  Now Playing
 */
export function useShortcuts() {
  const p = usePlayer();

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      const tag = el?.tagName;
      const typing = tag === 'INPUT' && !['range', 'checkbox', 'radio', 'color'].includes(el.type);
      if (typing || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      // Space on a focused button/link should still activate it.
      if (e.key === ' ' && (tag === 'BUTTON' || tag === 'A' || el?.getAttribute('role') === 'button')) return;
      // Arrow keys on a focused slider belong to the slider (it's already a seek/volume control).
      if (tag === 'INPUT' && el.type === 'range' && e.key.startsWith('Arrow')) return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          p.togglePlay();
          break;
        case 'ArrowRight':
          e.preventDefault();
          e.shiftKey ? p.next() : p.seekBy(5);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          e.shiftKey ? p.prev() : p.seekBy(-5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          p.setVolume(p.volume + 5);
          break;
        case 'ArrowDown':
          e.preventDefault();
          p.setVolume(p.volume - 5);
          break;
        case 'm':
        case 'M':
          p.toggleMute();
          break;
        case 's':
        case 'S':
          p.toggleShuffle();
          break;
        case 'r':
        case 'R':
          p.cycleRepeat();
          break;
        case 'n':
        case 'N':
          if (p.current) (p.nowPlayingOpen ? p.closeNowPlaying : p.openNowPlaying)();
          break;
        case 'Escape':
          if (p.nowPlayingOpen) p.closeNowPlaying();
          break;
        default:
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);
}
