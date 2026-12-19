// Data layer. The rest of the app talks to a "store" and doesn't care where data lives:
//   - supabaseStore: Postgres via Supabase, scoped to the logged-in user by Row Level Security
//   - localStore:    this browser's localStorage (used when no Supabase keys are configured)
//
// Both expose the same async API:
//   load() -> { songs, playlists }
//   saveSong(song) / removeSong(id)
//   savePlaylist(playlist) / removePlaylist(id)
//   saveMany({ songs, playlists })   (used by Import)

import { supabase, hasSupabase } from './supabase.js';
import { readJSON } from './utils.js';

// ---- row <-> object mapping (Supabase uses snake_case columns) -------------------

const songToRow = (s) => ({
  id: s.id,
  video_id: s.videoId,
  title: s.title,
  artist: s.artist ?? '',
  original_title: s.originalTitle ?? '',
  channel: s.channel ?? '',
  thumbnail: s.thumbnail ?? '',
  cover: s.cover ?? null,
  duration: Math.round(s.duration || 0),
  favorite: Boolean(s.favorite),
  theme: s.theme ?? {},
  colors: s.colors ?? null,
  created_at: new Date(s.addedAt ?? Date.now()).toISOString(),
});

const rowToSong = (r) => ({
  id: r.id,
  videoId: r.video_id,
  title: r.title,
  artist: r.artist ?? '',
  originalTitle: r.original_title ?? '',
  channel: r.channel ?? '',
  thumbnail: r.thumbnail ?? '',
  cover: r.cover ?? null,
  duration: r.duration ?? 0,
  favorite: Boolean(r.favorite),
  theme: r.theme ?? {},
  colors: r.colors ?? null,
  addedAt: new Date(r.created_at).getTime(),
});

const playlistToRow = (p) => ({
  id: p.id,
  name: p.name,
  song_ids: p.songIds ?? [],
  created_at: new Date(p.createdAt ?? Date.now()).toISOString(),
});

const rowToPlaylist = (r) => ({
  id: r.id,
  name: r.name,
  songIds: Array.isArray(r.song_ids) ? r.song_ids : [],
  createdAt: new Date(r.created_at).getTime(),
});

const check = ({ error }) => {
  if (error) throw new Error(error.message);
};

// ---- Supabase --------------------------------------------------------------------

function supabaseStore() {
  return {
    async load() {
      const [songs, playlists] = await Promise.all([
        supabase.from('songs').select('*').order('created_at', { ascending: false }),
        supabase.from('playlists').select('*').order('created_at', { ascending: true }),
      ]);
      check(songs);
      check(playlists);
      return { songs: songs.data.map(rowToSong), playlists: playlists.data.map(rowToPlaylist) };
    },
    async saveSong(song) {
      check(await supabase.from('songs').upsert(songToRow(song)));
    },
    async removeSong(id) {
      check(await supabase.from('songs').delete().eq('id', id));
    },
    async savePlaylist(pl) {
      check(await supabase.from('playlists').upsert(playlistToRow(pl)));
    },
    async removePlaylist(id) {
      check(await supabase.from('playlists').delete().eq('id', id));
    },
    async saveMany({ songs = [], playlists = [] }) {
      if (songs.length) check(await supabase.from('songs').upsert(songs.map(songToRow)));
      if (playlists.length) check(await supabase.from('playlists').upsert(playlists.map(playlistToRow)));
    },
  };
}

// ---- localStorage ----------------------------------------------------------------

const LS_KEY = 'tuneshelf:library:v1';

function localStore() {
  const read = () => {
    const data = readJSON(LS_KEY, null);
    return {
      songs: Array.isArray(data?.songs) ? data.songs : [],
      playlists: Array.isArray(data?.playlists) ? data.playlists : [],
    };
  };
  const write = (data) => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch {
      throw new Error('Browser storage is full or unavailable. Export your library and remove some custom covers.');
    }
  };
  const upsert = (list, item) => {
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item;
    else list.unshift(item);
  };

  return {
    async load() {
      return read();
    },
    async saveSong(song) {
      const data = read();
      upsert(data.songs, song);
      write(data);
    },
    async removeSong(id) {
      const data = read();
      data.songs = data.songs.filter((s) => s.id !== id);
      write(data);
    },
    async savePlaylist(pl) {
      const data = read();
      const i = data.playlists.findIndex((p) => p.id === pl.id);
      if (i >= 0) data.playlists[i] = pl;
      else data.playlists.push(pl);
      write(data);
    },
    async removePlaylist(id) {
      const data = read();
      data.playlists = data.playlists.filter((p) => p.id !== id);
      write(data);
    },
    async saveMany({ songs = [], playlists = [] }) {
      const data = read();
      songs.forEach((s) => upsert(data.songs, s));
      playlists.forEach((p) => data.playlists.push(p));
      write(data);
    },
  };
}

/** Pick the right store for the current user. */
export function createStore(user) {
  return hasSupabase && user && !user.local ? supabaseStore() : localStore();
}
