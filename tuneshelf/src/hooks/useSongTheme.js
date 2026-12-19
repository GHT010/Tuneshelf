import { useEffect, useMemo } from 'react';
import { applyTheme, buildTheme, DEFAULT_THEME } from '../lib/colors.js';

/**
 * Computes the theme for the playing song (its extracted colours + any manual override)
 * and applies it to <html>. With no song playing, the default purple theme is used.
 * Because the CSS variables are registered with @property, changing them animates.
 */
export function useSongTheme(song) {
  const vars = useMemo(
    () => (song ? buildTheme(song.colors, song.theme) : DEFAULT_THEME),
    [song?.id, song?.colors, song?.theme], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => applyTheme(vars), [vars]);
  return vars;
}
