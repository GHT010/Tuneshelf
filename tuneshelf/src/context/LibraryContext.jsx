import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { createStore } from '../lib/storage.js';
import { LinkError, bestThumbnail, fetchOEmbed, parseYouTubeInput, probeDuration } from '../lib/youtube.js';
import { cleanTitle } from '../lib/titleCleaner.js';
import { analyzeCover } from '../lib/colors.js';

// The library: songs + playlists, with optimistic updates that persist through lib/storage.js.

const LibraryCtx = createContext(null);
export const useLibrary = () => useContext(LibraryCtx);

export function LibraryProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const store = useMemo(() => createStore(user), [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [songs, setSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Refs always hold the latest value so back-to-back async actions (e.g. adding 5 links in a
  // row) don't read stale state.
  const songsRef = useRef(songs);
  const playlistsRef = useRef(playlists);
  const commitSongs = useCallback((next) => {
    songsRef.current = next;
    setSongs(next);
  }, []);
  const commitPlaylists = useCallback((next) => {
    playlistsRef.current = next;
    setPlaylists(next);
  }, []);

  // ---- initial load ----------------------------------------------------------------
  useEffect(() => {
    let live = true;
    setLoading(true);
    store
      .load()
      .then((data) => {
        if (!live) return;
        commitSongs(data.songs);
        commitPlaylists(data.playlists);
        setLoadError(null);
      })
      .catch((e) => live && setLoadError(e.message || 'Could not load your library.'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [store, commitSongs, commitPlaylists]);

  const songsById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);

  // ---- songs -----------------------------------------------------------------------

  /** Add one link. Throws LinkError with a friendly message when something is wrong. */
  const addSong = useCallback(
    async (input) => {
      const parsed = parseYouTubeInput(input);
      if (parsed.error) throw new LinkError(parsed.error, 'INVALID');

      const dup = songsRef.current.find((s) => s.videoId === parsed.id);
      if (dup) throw new LinkError(`Already in your library: “${dup.title}”`, 'DUPLICATE');

      const meta = await fetchOEmbed(parsed.id); // also verifies the video is embeddable
      const { artist, title } = cleanTitle(meta.title, meta.channel);
      // Thumbnail -> colours, and the duration probe, run in parallel to keep "Add" quick.
      const [{ thumbnail, colors }, duration] = await Promise.all([
        bestThumbnail(parsed.id).then(async (thumb) => ({ thumbnail: thumb, colors: await analyzeCover(thumb, parsed.id) })),
        probeDuration(parsed.id),
      ]);

      // Re-check: another add may have finished while we were awaiting.
      if (songsRef.current.some((s) => s.videoId === parsed.id)) {
        throw new LinkError('Already in your library.', 'DUPLICATE');
      }

      const song = {
        id: crypto.randomUUID(),
        videoId: parsed.id,
        title,
        artist,
        originalTitle: meta.title,
        channel: meta.channel,
        thumbnail,
        cover: null, // custom uploaded cover (data URL); null = use the thumbnail
        duration, // from probeDuration(); 0 if unknown, then saved the first time the song plays
        favorite: false,
        theme: { style: 'auto' },
        colors,
        addedAt: Date.now(),
      };

      commitSongs([song, ...songsRef.current]);
      try {
        await store.saveSong(song);
      } catch (e) {
        commitSongs(songsRef.current.filter((s) => s.id !== song.id));
        throw new LinkError(`Couldn't save the song: ${e.message}`, 'SAVE');
      }
      return song;
    },
    [store, commitSongs],
  );

  /** Merge `patch` into a song. Rolls back and toasts if saving fails (unless silent). */
  const updateSong = useCallback(
    async (id, patch, { silent = false } = {}) => {
      const before = songsRef.current;
      const target = before.find((s) => s.id === id);
      if (!target) return;
      const updated = { ...target, ...patch };
      commitSongs(before.map((s) => (s.id === id ? updated : s)));
      try {
        await store.saveSong(updated);
      } catch (e) {
        commitSongs(before);
        if (!silent) toast(`Couldn't save changes: ${e.message}`, 'error');
        throw e;
      }
    },
    [store, commitSongs, toast],
  );

  const toggleFavorite = useCallback(
    (id) => {
      const s = songsRef.current.find((x) => x.id === id);
      if (s) updateSong(id, { favorite: !s.favorite }).catch(() => {});
    },
    [updateSong],
  );

  const deleteSong = useCallback(
    async (id) => {
      const beforeSongs = songsRef.current;
      const beforePlaylists = playlistsRef.current;
      commitSongs(beforeSongs.filter((s) => s.id !== id));
      const touched = beforePlaylists.filter((p) => p.songIds.includes(id));
      const nextPlaylists = beforePlaylists.map((p) =>
        p.songIds.includes(id) ? { ...p, songIds: p.songIds.filter((x) => x !== id) } : p,
      );
      commitPlaylists(nextPlaylists);
      try {
        await store.removeSong(id);
        await Promise.all(touched.map((p) => store.savePlaylist(nextPlaylists.find((n) => n.id === p.id))));
      } catch (e) {
        commitSongs(beforeSongs);
        commitPlaylists(beforePlaylists);
        toast(`Couldn't delete: ${e.message}`, 'error');
      }
    },
    [store, commitSongs, commitPlaylists, toast],
  );

  // ---- playlists -------------------------------------------------------------------

  const savePlaylistOptimistic = useCallback(
    async (next, before) => {
      commitPlaylists(next);
      const changed = next.filter((p) => before.find((b) => b.id === p.id) !== p);
      try {
        await Promise.all(changed.map((p) => store.savePlaylist(p)));
      } catch (e) {
        commitPlaylists(before);
        toast(`Couldn't save playlist: ${e.message}`, 'error');
      }
    },
    [store, commitPlaylists, toast],
  );

  const createPlaylist = useCallback(
    async (name, songIds = []) => {
      const pl = { id: crypto.randomUUID(), name: name.trim() || 'Untitled playlist', songIds, createdAt: Date.now() };
      await savePlaylistOptimistic([...playlistsRef.current, pl], playlistsRef.current);
      return pl;
    },
    [savePlaylistOptimistic],
  );

  const renamePlaylist = useCallback(
    (id, name) => {
      const before = playlistsRef.current;
      savePlaylistOptimistic(
        before.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)),
        before,
      );
    },
    [savePlaylistOptimistic],
  );

  const deletePlaylist = useCallback(
    async (id) => {
      const before = playlistsRef.current;
      commitPlaylists(before.filter((p) => p.id !== id));
      try {
        await store.removePlaylist(id);
      } catch (e) {
        commitPlaylists(before);
        toast(`Couldn't delete playlist: ${e.message}`, 'error');
      }
    },
    [store, commitPlaylists, toast],
  );

  const addToPlaylist = useCallback(
    (playlistId, songId) => {
      const before = playlistsRef.current;
      const pl = before.find((p) => p.id === playlistId);
      if (!pl || pl.songIds.includes(songId)) return false;
      savePlaylistOptimistic(
        before.map((p) => (p.id === playlistId ? { ...p, songIds: [...p.songIds, songId] } : p)),
        before,
      );
      return true;
    },
    [savePlaylistOptimistic],
  );

  const removeFromPlaylist = useCallback(
    (playlistId, songId) => {
      const before = playlistsRef.current;
      savePlaylistOptimistic(
        before.map((p) => (p.id === playlistId ? { ...p, songIds: p.songIds.filter((x) => x !== songId) } : p)),
        before,
      );
    },
    [savePlaylistOptimistic],
  );

  // ---- export / import -------------------------------------------------------------

  const exportLibrary = useCallback(
    () => ({
      app: 'tuneshelf',
      version: 1,
      exportedAt: new Date().toISOString(),
      songs: songsRef.current,
      playlists: playlistsRef.current,
    }),
    [],
  );

  /** Merge an exported JSON object into the library. Existing videos are skipped. */
  const importLibrary = useCallback(
    async (data) => {
      if (!data || data.app !== 'tuneshelf' || !Array.isArray(data.songs)) {
        throw new Error("That file doesn't look like a Tuneshelf export.");
      }
      const haveVideo = new Set(songsRef.current.map((s) => s.videoId));
      const haveId = new Set(songsRef.current.map((s) => s.id));
      const idMap = new Map(); // id in file -> id in library
      const newSongs = [];

      for (const raw of data.songs) {
        if (!raw?.videoId || !raw?.title) continue;
        const existing = songsRef.current.find((s) => s.videoId === raw.videoId);
        if (existing) {
          idMap.set(raw.id, existing.id);
          continue;
        }
        if (haveVideo.has(raw.videoId)) continue; // duplicate inside the file itself
        const id = haveId.has(raw.id) || !raw.id ? crypto.randomUUID() : raw.id;
        haveVideo.add(raw.videoId);
        haveId.add(id);
        idMap.set(raw.id, id);
        newSongs.push({
          id,
          videoId: raw.videoId,
          title: String(raw.title),
          artist: String(raw.artist ?? ''),
          originalTitle: String(raw.originalTitle ?? raw.title),
          channel: String(raw.channel ?? ''),
          thumbnail: raw.thumbnail || `https://i.ytimg.com/vi/${raw.videoId}/mqdefault.jpg`,
          cover: raw.cover ?? null,
          duration: Number(raw.duration) || 0,
          favorite: Boolean(raw.favorite),
          theme: raw.theme ?? { style: 'auto' },
          colors: raw.colors ?? null,
          addedAt: Number(raw.addedAt) || Date.now(),
        });
      }

      const newPlaylists = (Array.isArray(data.playlists) ? data.playlists : []).map((p) => ({
        id: crypto.randomUUID(),
        name: String(p.name ?? 'Imported playlist'),
        songIds: (p.songIds ?? []).map((sid) => idMap.get(sid)).filter(Boolean),
        createdAt: Number(p.createdAt) || Date.now(),
      }));

      await store.saveMany({ songs: newSongs, playlists: newPlaylists });
      commitSongs([...newSongs, ...songsRef.current].sort((a, b) => b.addedAt - a.addedAt));
      commitPlaylists([...playlistsRef.current, ...newPlaylists]);
      return { songs: newSongs.length, playlists: newPlaylists.length, skipped: data.songs.length - newSongs.length };
    },
    [store, commitSongs, commitPlaylists],
  );

  const value = useMemo(
    () => ({
      songs,
      playlists,
      songsById,
      loading,
      loadError,
      addSong,
      updateSong,
      toggleFavorite,
      deleteSong,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addToPlaylist,
      removeFromPlaylist,
      exportLibrary,
      importLibrary,
    }),
    [
      songs, playlists, songsById, loading, loadError, addSong, updateSong, toggleFavorite, deleteSong,
      createPlaylist, renamePlaylist, deletePlaylist, addToPlaylist, removeFromPlaylist, exportLibrary, importLibrary,
    ],
  );

  return <LibraryCtx.Provider value={value}>{children}</LibraryCtx.Provider>;
}
