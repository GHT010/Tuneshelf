import { useMemo, useState } from 'react';
import { ArrowLeft, ListMusic, Pencil, Plus, Trash2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import Cover from '../components/Cover.jsx';
import Modal from '../components/Modal.jsx';
import SongBrowser from '../components/SongBrowser.jsx';

export default function PlaylistsView() {
  const { playlists, songsById, createPlaylist, renamePlaylist, deletePlaylist } = useLibrary();
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');

  const open = playlists.find((p) => p.id === openId) ?? null;
  const openSongs = useMemo(
    () => (open ? open.songIds.map((id) => songsById.get(id)).filter(Boolean) : []),
    [open, songsById],
  );

  // ---- a single playlist ----
  if (open) {
    return (
      <div className="space-y-6">
        <button className="btn btn-ghost !px-3 !py-2" onClick={() => setOpenId(null)}>
          <ArrowLeft className="h-4 w-4" /> All playlists
        </button>
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{open.name}</h1>
            <p className="mt-1 muted">{openSongs.length} {openSongs.length === 1 ? 'song' : 'songs'}</p>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-ghost" onClick={() => { setName(open.name); setRenaming(true); }}>
              <Pencil className="h-4 w-4" /> Rename
            </button>
            <button className="btn btn-ghost text-red-400" onClick={() => setDeleting(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </header>

        <SongBrowser
          songs={openSongs}
          playlistId={open.id}
          keepOrder
          emptyMessage="This playlist is empty. Use ⋮ → “Add to playlist” on any song."
        />

        {renaming && (
          <Modal title="Rename playlist" onClose={() => setRenaming(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renamePlaylist(open.id, name);
                setRenaming(false);
              }}
              className="flex gap-2"
            >
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
              <button className="btn btn-accent">Save</button>
            </form>
          </Modal>
        )}
        {deleting && (
          <Modal title="Delete playlist?" onClose={() => setDeleting(false)}>
            <p className="muted">“{open.name}” will be deleted. The songs stay in your library.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setDeleting(false)}>Cancel</button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  deletePlaylist(open.id);
                  setDeleting(false);
                  setOpenId(null);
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

  // ---- list of playlists ----
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Playlists</h1>
          <p className="mt-1 muted">{playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}</p>
        </div>
        <button className="btn btn-accent" onClick={() => { setName(''); setCreating(true); }}>
          <Plus className="h-4 w-4" /> New playlist
        </button>
      </header>

      {playlists.length === 0 ? (
        <div className="surface rounded-3xl px-6 py-16 text-center">
          <ListMusic className="mx-auto mb-3 h-10 w-10 accent" />
          <h2 className="text-xl font-bold">No playlists yet</h2>
          <p className="mx-auto mt-1 max-w-sm muted">Group songs by mood, trip or project. Create one, then add songs from the ⋮ menu.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {playlists.map((pl) => {
            const covers = pl.songIds.map((id) => songsById.get(id)).filter(Boolean).slice(0, 4);
            return (
              <li key={pl.id}>
                <button onClick={() => setOpenId(pl.id)} className="surface surface-hover w-full rounded-2xl p-3 text-left transition hover:-translate-y-0.5">
                  <div className="grid aspect-square grid-cols-2 gap-1 overflow-hidden rounded-xl">
                    {covers.length === 0 && (
                      <div className="surface col-span-2 row-span-2 flex items-center justify-center"><ListMusic className="h-10 w-10 muted" /></div>
                    )}
                    {covers.length === 1 && <Cover song={covers[0]} className="col-span-2 row-span-2 h-full w-full" />}
                    {covers.length > 1 && [0, 1, 2, 3].map((i) => (covers[i] ? <Cover key={i} song={covers[i]} className="h-full w-full" /> : <div key={i} className="surface" />))}
                  </div>
                  <h3 className="mt-3 truncate font-bold">{pl.name}</h3>
                  <p className="text-xs muted">{pl.songIds.length} {pl.songIds.length === 1 ? 'song' : 'songs'}</p>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {creating && (
        <Modal title="New playlist" onClose={() => setCreating(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await createPlaylist(name);
              setCreating(false);
            }}
            className="flex gap-2"
          >
            <input className="input" placeholder="Playlist name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
            <button className="btn btn-accent">Create</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
