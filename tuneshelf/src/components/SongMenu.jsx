import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Heart, ListEnd, ListPlus, ListStart, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { watchUrl } from '../lib/youtube.js';
import IconButton from './IconButton.jsx';
import Modal from './Modal.jsx';

/**
 * "⋮" menu for a song: queue actions, favourite, add to playlist, edit, delete.
 * `playlistId` is passed when the song is shown inside a playlist (adds "Remove from playlist").
 */
export default function SongMenu({ song, playlistId }) {
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rootRef = useRef(null);
  const { toggleFavorite, deleteSong, removeFromPlaylist } = useLibrary();
  const player = usePlayer();
  const { openEdit } = useUI();

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (fn) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        label={`More actions for ${song.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="h-9 w-9"
      >
        <MoreVertical className="h-5 w-5" />
      </IconButton>

      {open && (
        <div
          role="menu"
          className="bar absolute right-0 top-full z-30 mt-1 w-56 animate-fade-in rounded-2xl p-1.5 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <Item icon={ListStart} onClick={run(() => player.playNext(song.id))}>Play next</Item>
          <Item icon={ListEnd} onClick={run(() => player.enqueue(song.id))}>Add to queue</Item>
          <Item icon={ListPlus} onClick={run(() => setPicker(true))}>Add to playlist…</Item>
          <Item icon={Heart} onClick={run(() => toggleFavorite(song.id))}>
            {song.favorite ? 'Remove from favorites' : 'Add to favorites'}
          </Item>
          <Item icon={Pencil} onClick={run(() => openEdit(song.id))}>Edit details & theme</Item>
          {playlistId && (
            <Item icon={ListPlus} onClick={run(() => removeFromPlaylist(playlistId, song.id))}>Remove from this playlist</Item>
          )}
          {/* Opening the original is optional and only on request - playback never leaves the site. */}
          <a
            role="menuitem"
            href={watchUrl(song.videoId)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm surface-hover"
            onClick={() => setOpen(false)}
          >
            <ExternalLink className="h-4 w-4 muted" /> Open on YouTube
          </a>
          <Item icon={Trash2} danger onClick={run(() => setConfirmDelete(true))}>Delete from library</Item>
        </div>
      )}

      {picker && <PlaylistPicker song={song} onClose={() => setPicker(false)} />}
      {confirmDelete && (
        <Modal title="Delete song?" onClose={() => setConfirmDelete(false)}>
          <p className="muted">
            “{song.title}” will be removed from your library and from all playlists. This can't be undone.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button
              className="btn btn-danger"
              onClick={() => {
                setConfirmDelete(false);
                deleteSong(song.id);
              }}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Item({ icon: Icon, danger, onClick, children }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm surface-hover ${danger ? 'text-red-400' : ''}`}
    >
      <Icon className={`h-4 w-4 ${danger ? '' : 'muted'}`} /> {children}
    </button>
  );
}

/** Dialog to choose a playlist (or create a new one) for a song. */
export function PlaylistPicker({ song, onClose }) {
  const { playlists, addToPlaylist, createPlaylist } = useLibrary();
  const toast = useToast();
  const [name, setName] = useState('');

  const add = (pl) => {
    toast(addToPlaylist(pl.id, song.id) ? `Added to “${pl.name}”` : `Already in “${pl.name}”`);
    onClose();
  };
  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pl = await createPlaylist(name, [song.id]);
    toast(`Created “${pl.name}”`);
    onClose();
  };

  return (
    <Modal title="Add to playlist" onClose={onClose}>
      <ul className="mb-4 max-h-60 space-y-1 overflow-y-auto">
        {playlists.length === 0 && <li className="py-2 text-sm muted">No playlists yet. Create your first below.</li>}
        {playlists.map((pl) => (
          <li key={pl.id}>
            <button
              type="button"
              onClick={() => add(pl)}
              className="surface-hover flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left"
            >
              <span className="truncate font-medium">{pl.name}</span>
              <span className="text-xs muted">{pl.songIds.includes(song.id) ? 'Added ✓' : `${pl.songIds.length} songs`}</span>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={create} className="flex gap-2">
        <input className="input" placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        <button className="btn btn-accent" disabled={!name.trim()}>Create</button>
      </form>
    </Modal>
  );
}
