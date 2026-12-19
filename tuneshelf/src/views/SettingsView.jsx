import { useRef, useState } from 'react';
import { Download, LogOut, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const SHORTCUTS = [
  ['Space', 'Play / pause'],
  ['← / →', 'Seek 5 seconds back / forward'],
  ['Shift + ← / →', 'Previous / next song'],
  ['↑ / ↓', 'Volume up / down'],
  ['M', 'Mute'],
  ['S', 'Shuffle'],
  ['R', 'Repeat (off → all → one)'],
  ['N', 'Open / close Now Playing'],
  ['Esc', 'Close Now Playing or a dialog'],
];

export default function SettingsView() {
  const { user, hasSupabase, signOut } = useAuth();
  const { songs, playlists, exportLibrary, importLibrary } = useLibrary();
  const toast = useToast();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const doExport = () => {
    const blob = new Blob([JSON.stringify(exportLibrary(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tuneshelf-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Library exported');
  };

  const doImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const data = JSON.parse(await file.text());
      const r = await importLibrary(data);
      toast(`Imported ${r.songs} new ${r.songs === 1 ? 'song' : 'songs'} and ${r.playlists} ${r.playlists === 1 ? 'playlist' : 'playlists'}${r.skipped ? ` (${r.skipped} already existed)` : ''}`);
    } catch (err) {
      toast(err instanceof SyntaxError ? "That file isn't valid JSON." : err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Settings</h1>

      <section className="surface rounded-3xl p-5">
        <h2 className="text-lg font-bold">Account & sync</h2>
        {hasSupabase ? (
          <>
            <p className="mt-1 muted">Signed in as <strong className="text-[color:var(--text)]">{user?.email}</strong>. Your library syncs across every device you sign in on.</p>
            <button className="btn btn-ghost mt-4" onClick={signOut}><LogOut className="h-4 w-4" /> Sign out</button>
          </>
        ) : (
          <p className="mt-1 muted">
            Running in <strong className="text-[color:var(--text)]">local-only mode</strong>: your library lives in this browser only. Add your Supabase keys
            (see the README) to enable login and sync across devices. Until then, use Export / Import to move your library.
          </p>
        )}
      </section>

      <section className="surface rounded-3xl p-5">
        <h2 className="text-lg font-bold">Backup</h2>
        <p className="mt-1 muted">{songs.length} songs and {playlists.length} playlists. Export saves everything, including custom covers, as a JSON file. Import merges a file into your library and skips songs you already have.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-accent" onClick={doExport}><Download className="h-4 w-4" /> Export library</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> {busy ? 'Importing…' : 'Import library'}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={doImport} aria-label="Import library file" />
        </div>
      </section>

      <section className="surface rounded-3xl p-5">
        <h2 className="text-lg font-bold">Keyboard shortcuts</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
          {SHORTCUTS.map(([k, d]) => (
            <div key={k} className="contents">
              <dt><kbd className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs">{k}</kbd></dt>
              <dd className="muted">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="px-1 text-xs muted">
        Songs are played through YouTube's official embedded player. Tuneshelf never downloads or extracts audio, and playback still follows each video's own availability and YouTube's terms.
      </p>
    </div>
  );
}
