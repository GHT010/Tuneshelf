import { useMemo } from 'react';
import { useLibrary } from '../context/LibraryContext.jsx';
import SongBrowser from '../components/SongBrowser.jsx';

export default function FavoritesView() {
  const { songs } = useLibrary();
  const favorites = useMemo(() => songs.filter((s) => s.favorite), [songs]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">Favorites</h1>
        <p className="mt-1 muted">{favorites.length} {favorites.length === 1 ? 'song' : 'songs'}</p>
      </header>
      <SongBrowser songs={favorites} emptyMessage="Tap the heart on any song to keep it here." />
    </div>
  );
}
