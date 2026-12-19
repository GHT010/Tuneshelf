import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Sparkles } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { analyzeCover, buildTheme, fallbackPalette, squareCropFromFile, THEME_STYLES } from '../lib/colors.js';
import { cleanTitle } from '../lib/titleCleaner.js';
import { cn } from '../lib/utils.js';
import Cover from './Cover.jsx';
import Modal from './Modal.jsx';

/**
 * Edit dialog: fix the guessed artist/title, upload your own cover, and override the theme
 * (style + custom colours). A live preview shows the result before you save.
 */
export default function EditSong() {
  const { editingId, closeEdit } = useUI();
  const { songsById } = useLibrary();
  const song = editingId ? songsById.get(editingId) : null;
  if (!song) return null;
  return <EditForm key={song.id} song={song} onClose={closeEdit} />;
}

function EditForm({ song, onClose }) {
  const { updateSong } = useLibrary();
  const toast = useToast();
  const fileRef = useRef(null);

  const [title, setTitle] = useState(song.title);
  const [artist, setArtist] = useState(song.artist);
  const [cover, setCover] = useState(song.cover); // data URL or null
  const [colors, setColors] = useState(song.colors);
  const [style, setStyle] = useState(song.theme?.style ?? 'auto');
  const [bg, setBg] = useState(song.theme?.bg ?? null);
  const [accent, setAccent] = useState(song.theme?.accent ?? null);
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => buildTheme(colors, { style, bg, accent }), [colors, style, bg, accent]);

  // Re-extract colours when the cover changes (custom upload or reset to thumbnail).
  const recolor = async (src) => setColors(await analyzeCover(src, song.videoId));

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose an image file.', 'error');
      return;
    }
    try {
      const data = await squareCropFromFile(file);
      setCover(data);
      setBg(null);
      setAccent(null);
      await recolor(data);
    } catch {
      toast("Couldn't read that image.", 'error');
    }
  };

  const resetCover = async () => {
    setCover(null);
    await recolor(song.thumbnail);
  };

  const guess = () => {
    const g = cleanTitle(song.originalTitle || song.title, song.channel);
    setTitle(g.title);
    setArtist(g.artist);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSong(song.id, {
        title: title.trim() || song.title,
        artist: artist.trim(),
        cover,
        colors: colors ?? fallbackPalette(song.videoId),
        theme: { style, ...(bg ? { bg } : {}), ...(accent ? { accent } : {}) },
      });
      toast('Saved');
      onClose();
    } catch {
      setSaving(false); // updateSong already showed an error toast
    }
  };

  const customised = bg || accent;

  return (
    <Modal title="Edit song" onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-6 md:grid-cols-[13rem_1fr]">
        {/* Cover + live theme preview */}
        <div className="space-y-3">
          <div className="theme-scope overflow-hidden rounded-2xl p-3" style={{ ...preview, background: `linear-gradient(160deg, ${preview['--bg-from']}, ${preview['--bg-to']})`, color: preview['--text'], transition: 'none' }}>
            <Cover song={{ ...song, cover }} className="w-full rounded-xl" />
            <p className="mt-2 truncate text-sm font-bold">{title || 'Title'}</p>
            <p className="truncate text-xs" style={{ color: preview['--muted'] }}>{artist || 'Artist'}</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-2 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${preview['--accent']}, ${preview['--accent-2']})` }} />
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: preview['--accent'], color: preview['--on-accent'] }}>PLAY</span>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} aria-label="Upload cover image" />
          <button type="button" className="btn btn-ghost w-full" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="h-4 w-4" /> Upload cover
          </button>
          {cover && (
            <button type="button" className="btn btn-ghost w-full" onClick={resetCover}>
              <RotateCcw className="h-4 w-4" /> Use video thumbnail
            </button>
          )}
        </div>

        <div className="space-y-5">
          <div className="space-y-3">
            <Field label="Title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
            </Field>
            <Field label="Artist">
              <input className="input" value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={200} />
            </Field>
            <button type="button" className="btn btn-ghost !py-2 text-xs" onClick={guess}>
              <Sparkles className="h-3.5 w-3.5" /> Re-guess from the YouTube title
            </button>
            <p className="truncate text-xs muted" title={song.originalTitle}>Original: {song.originalTitle || '—'} · {song.channel}</p>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Theme style</legend>
            <div className="flex flex-wrap gap-2">
              {THEME_STYLES.map((s) => (
                <button key={s.id} type="button" className="chip" aria-pressed={style === s.id} title={s.hint} onClick={() => setStyle(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Custom colours <span className="font-normal muted">(optional)</span></legend>
            <div className="flex flex-wrap items-end gap-4">
              <ColorField label="Background" value={bg ?? preview['--bg-from']} onChange={setBg} />
              <ColorField label="Accent" value={accent ?? preview['--accent']} onChange={setAccent} />
              {customised && (
                <button type="button" className="btn btn-ghost !py-2 text-xs" onClick={() => { setBg(null); setAccent(null); }}>
                  Reset colours
                </button>
              )}
            </div>
            <p className="mt-2 text-xs muted">Text colour is chosen automatically so it stays readable on your background.</p>
          </fieldset>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className={cn('btn btn-accent min-w-24')} disabled={saving || !title.trim()}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-3">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} />
      <span className="text-sm">
        <span className="block font-semibold">{label}</span>
        <span className="text-xs uppercase muted">{value}</span>
      </span>
    </label>
  );
}
