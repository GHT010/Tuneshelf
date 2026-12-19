import { useState } from 'react';
import { Link2, Loader2, Plus } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { extractLinks } from '../lib/youtube.js';

/**
 * The prominent "paste a link" box. Accepts one link or several (separated by spaces, commas
 * or new lines). Shows a loading state, then an inline error if a link is invalid, a duplicate,
 * or can't be embedded.
 */
export default function AddSong() {
  const { addSong } = useLibrary();
  const toast = useToast();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(''); // "Adding 2 of 3..."
  const [errors, setErrors] = useState([]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const links = extractLinks(value);
    if (!links.length) {
      setErrors(['Paste a YouTube link first.']);
      return;
    }
    setBusy(true);
    setErrors([]);
    const failed = []; // error messages
    const failedLinks = []; // the links that produced them, to leave in the box for a retry
    let added = 0;
    let lastTitle = '';

    for (let i = 0; i < links.length; i++) {
      if (links.length > 1) setStatus(`Adding ${i + 1} of ${links.length}…`);
      else setStatus('Fetching song info…');
      try {
        const song = await addSong(links[i]);
        added++;
        lastTitle = song.title;
      } catch (err) {
        failed.push(links.length > 1 ? `${shorten(links[i])}: ${err.message}` : err.message);
        failedLinks.push(links[i]);
      }
    }

    setBusy(false);
    setStatus('');
    setErrors(failed);
    // Keep only the failed links in the box so they can be fixed and retried.
    setValue(failedLinks.join('\n'));
    if (added === 1) toast(`Added “${lastTitle}”`);
    else if (added > 1) toast(`Added ${added} songs`);
  };

  return (
    <form onSubmit={submit} className="surface rounded-3xl p-3 sm:p-4" aria-label="Add music">
      <label htmlFor="link" className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
        <Link2 className="h-4 w-4 accent" /> Add music from a YouTube link
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        {/* A textarea (not an input) so pasting several links keeps their line breaks.
            Enter submits, Shift+Enter adds a new line. */}
        <textarea
          id="link"
          rows={1}
          className="input max-h-40 min-h-[3rem] flex-1 resize-none"
          placeholder="Paste a youtube.com, youtu.be or music.youtube.com link…"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit(e);
            }
          }}
          ref={(el) => {
            if (el) {
              el.style.height = 'auto';
              el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
            }
          }}
          disabled={busy}
          autoComplete="off"
          spellCheck="false"
          aria-invalid={errors.length > 0}
          aria-describedby={errors.length ? 'link-errors' : undefined}
        />
        <button type="submit" disabled={busy || !value.trim()} className="btn btn-accent sm:min-w-32">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {busy ? 'Adding…' : 'Add song'}
        </button>
      </div>
      <p className="mt-2 px-1 text-xs muted" aria-live="polite">
        {busy ? status : 'Tip: you can paste several links at once, one per line.'}
      </p>
      {errors.length > 0 && (
        <ul id="link-errors" role="alert" className="mt-2 space-y-1 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
          {errors.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      )}
    </form>
  );
}

const shorten = (s) => (s.length > 40 ? `${s.slice(0, 37)}…` : s);
