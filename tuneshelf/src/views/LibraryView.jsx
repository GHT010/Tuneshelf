import { Loader2, Music } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import AddSong from '../components/AddSong.jsx';
import SongBrowser from '../components/SongBrowser.jsx';

export default function LibraryView() {
  const { songs, loading, loadError } = useLibrary();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">Your library</h1>
        <p className="mt-1 muted">{loading ? 'Loading…' : `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`}</p>
      </header>

      <AddSong />

      {loadError && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">
          Couldn't load your library: {loadError}. Did you run <code>supabase/schema.sql</code>?
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading library">
          <Loader2 className="h-8 w-8 animate-spin accent" />
        </div>
      ) : songs.length === 0 && !loadError ? (
        <div className="surface rounded-3xl px-6 py-16 text-center">
          <Music className="mx-auto mb-3 h-10 w-10 accent" />
          <h2 className="text-xl font-bold">Your shelf is empty</h2>
          <p className="mx-auto mt-1 max-w-sm muted">Paste a YouTube link above and your first song will appear here, ready to play right on this page.</p>
        </div>
      ) : (
        <SongBrowser songs={songs} emptyMessage="Nothing here yet." />
      )}
    </div>
  );
}
