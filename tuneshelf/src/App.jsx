import { useState } from 'react';
import { Heart, Library, ListMusic, Loader2, Music2, Settings } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { UIProvider } from './context/UIContext.jsx';
import { LibraryProvider } from './context/LibraryContext.jsx';
import { PlayerProvider, usePlayer } from './context/PlayerContext.jsx';
import { useSongTheme } from './hooks/useSongTheme.js';
import { useShortcuts } from './hooks/useShortcuts.js';
import PlayerBar from './components/PlayerBar.jsx';
import NowPlaying from './components/NowPlaying.jsx';
import EditSong from './components/EditSong.jsx';
import AuthScreen from './views/AuthScreen.jsx';
import LibraryView from './views/LibraryView.jsx';
import FavoritesView from './views/FavoritesView.jsx';
import PlaylistsView from './views/PlaylistsView.jsx';
import SettingsView from './views/SettingsView.jsx';
import { cn } from './lib/utils.js';

const TABS = [
  { id: 'library', label: 'Library', icon: Library, View: LibraryView },
  { id: 'favorites', label: 'Favorites', icon: Heart, View: FavoritesView },
  { id: 'playlists', label: 'Playlists', icon: ListMusic, View: PlaylistsView },
  { id: 'settings', label: 'Settings', icon: Settings, View: SettingsView },
];

/** Root: auth gate, then the providers that must outlive navigation (library + player). */
export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </AuthProvider>
  );
}

function Gate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="app-bg flex min-h-full items-center justify-center" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin accent" />
      </div>
    );
  }
  if (!user) return <AuthScreen />;
  // key=user.id: switching accounts remounts everything, so no data leaks between users.
  return (
    <LibraryProvider key={user.id}>
      <UIProvider>
        <PlayerProvider>
          <Shell />
        </PlayerProvider>
      </UIProvider>
    </LibraryProvider>
  );
}

function Shell() {
  const [tab, setTab] = useState('library');
  const player = usePlayer();
  useSongTheme(player.current); // whole app glides into the playing song's theme
  useShortcuts();

  const { View } = TABS.find((t) => t.id === tab);
  // Leave room for the fixed player bar so the last row isn't covered.
  const padBottom = player.current ? 'pb-44 md:pb-36' : 'pb-24 md:pb-10';

  return (
    <div className="app-bg min-h-full md:flex">
      {/* Desktop sidebar */}
      <nav aria-label="Main" className="hidden w-60 shrink-0 flex-col gap-1 border-r border-white/10 p-4 md:sticky md:top-0 md:flex md:h-screen">
        <div className="mb-6 flex items-center gap-3 px-2 pt-2">
          <span className="btn-accent flex h-10 w-10 items-center justify-center rounded-xl"><Music2 className="h-5 w-5" /></span>
          <span className="text-xl font-extrabold tracking-tight">Tuneshelf</span>
        </div>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-left font-semibold transition surface-hover', tab === id && 'bg-white/10 accent')}
          >
            <Icon className="h-5 w-5" /> {label}
          </button>
        ))}
      </nav>

      <main className={cn('min-w-0 flex-1 px-4 pt-6 md:px-8 md:pt-10', padBottom)}>
        {player.apiError && (
          <p role="alert" className="mb-4 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-300">{player.apiError}</p>
        )}
        <div className="mx-auto max-w-6xl" key={tab}>
          <div className="animate-fade-in"><View /></div>
        </div>
      </main>

      {/* One fixed bottom stack: player bar on top, mobile tabs underneath, so they can never overlap. */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <PlayerBar />
        <nav
          aria-label="Main"
          className="bar grid grid-cols-4 pb-[env(safe-area-inset-bottom)] md:hidden"
          style={{ borderRadius: 0, borderLeft: 0, borderRight: 0, borderBottom: 0 }}
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', tab === id ? 'accent' : 'muted')}
            >
              <Icon className="h-5 w-5" /> {label}
            </button>
          ))}
        </nav>
      </div>
      <NowPlaying />
      <EditSong />
    </div>
  );
}
