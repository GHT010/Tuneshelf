import { useMemo, useState } from 'react';
import { LayoutGrid, List, Play, Search, Shuffle } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { loadPrefs, savePrefs } from '../lib/utils.js';
import { SongCard, SongRow } from './SongCard.jsx';

const SORTS = [
  { id: 'recent', label: 'Recently added' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'artist', label: 'Artist A–Z' },
];

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/**
 * Reusable song list with search, sort and grid/list toggle. Used by Library, Favorites and
 * each playlist. Playing a song makes the *visible, sorted* list the queue.
 *
 * `keepOrder` (playlists) skips sorting so the playlist's own order is shown, and hides the sort menu.
 */
export default function SongBrowser({ songs, emptyMessage, playlistId, keepOrder = false }) {
  const player = usePlayer();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('recent');
  const [view, setViewState] = useState(() => loadPrefs().view ?? 'grid');
  const setView = (v) => {
    setViewState(v);
    savePrefs({ ...loadPrefs(), view: v });
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q
      ? songs.filter((s) => `${s.title} ${s.artist} ${s.channel}`.toLowerCase().includes(q))
      : [...songs];
    if (!keepOrder) {
      list.sort((a, b) => {
        if (sort === 'title') return collator.compare(a.title, b.title);
        if (sort === 'artist') return collator.compare(a.artist || a.channel, b.artist || b.channel) || collator.compare(a.title, b.title);
        return b.addedAt - a.addedAt;
      });
    }
    return list;
  }, [songs, query, sort, keepOrder]);

  const ids = visible.map((s) => s.id);

  return (
    <section aria-label="Songs">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 muted" />
          <input
            type="search"
            className="input !py-2.5 pl-10"
            placeholder="Search title, artist, channel…"
            aria-label="Search songs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {!keepOrder && (
          <select
            className="input !w-auto !py-2.5"
            aria-label="Sort songs"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
        )}

        <div className="surface flex rounded-xl p-1" role="group" aria-label="View">
          <button type="button" className="icon-btn h-9 w-9 rounded-lg" aria-pressed={view === 'grid'} aria-label="Grid view" onClick={() => setView('grid')}>
            <LayoutGrid className="h-5 w-5" />
          </button>
          <button type="button" className="icon-btn h-9 w-9 rounded-lg" aria-pressed={view === 'list'} aria-label="List view" onClick={() => setView('list')}>
            <List className="h-5 w-5" />
          </button>
        </div>

        <button type="button" className="btn btn-accent" disabled={!ids.length} onClick={() => player.playAll(ids, { shuffle: false })}>
          <Play className="h-4 w-4" fill="currentColor" /> Play
        </button>
        <button type="button" className="btn btn-ghost" disabled={!ids.length} onClick={() => player.playAll(ids, { shuffle: true })}>
          <Shuffle className="h-4 w-4" /> Shuffle
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="surface rounded-3xl px-6 py-14 text-center">
          <p className="muted">{query ? `No songs match “${query}”.` : emptyMessage}</p>
        </div>
      ) : view === 'grid' ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {visible.map((song) => (
            <li key={song.id}>
              <SongCard song={song} playlistId={playlistId} onPlay={() => player.playSong(song.id, ids)} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-1">
          {visible.map((song, i) => (
            <SongRow key={song.id} song={song} index={i} playlistId={playlistId} onPlay={() => player.playSong(song.id, ids)} />
          ))}
        </ul>
      )}
    </section>
  );
}
