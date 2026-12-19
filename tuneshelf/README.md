# Tuneshelf

A personal music library. Paste YouTube links, and the songs play **inside the site** through YouTube's official embedded player, with your own player UI, a persistent bottom bar, and a unique colour theme for every song.

- **React + Vite + Tailwind CSS** front end, **Supabase** (Postgres + email login) for sync across devices.
- No Supabase keys? It automatically runs in **local-only mode** (library saved in your browser, with Export/Import JSON).
- Audio is never downloaded or extracted. Playback uses the YouTube IFrame Player API only.

## Features

| Area | What you get |
| --- | --- |
| Add music | Paste `youtube.com/watch`, `youtu.be`, `music.youtube.com`, `/shorts/`, `/embed/` links (extra params like `&list=`, `?si=`, `&t=` are ignored). Several links at once. Duplicate and invalid-link detection, loading state, and a clear error when a video can't be embedded. |
| Recognition | Title, channel and thumbnail from YouTube oEmbed. The title is cleaned (`(Official Video)`, `[HD]`, `Lyrics`, `ft.` clutter removed) and split into **Artist / Title**. Edit anything afterwards. Duration is read when the song is added. |
| Player | Custom play/pause, previous/next, seek bar, time, volume, shuffle, repeat (off/all/one). Persistent bottom bar. Media Session (lock screen + keyboard media keys). |
| Themes | Dominant + accent colours are sampled from the cover on a canvas. Each song gets a gradient background, accent, and an auto-contrast text colour. The app glides into the theme when a song plays. Override with styles (Auto / Neon / Minimal / Vintage / Dark) or your own colours. |
| Covers | Video thumbnail cropped square, or upload your own image. |
| Library | Grid / list, search, sort (recent, title, artist), favourites, playlists, edit, delete, queue ("Play next", "Add to queue"). |
| Now Playing | Full-screen view with big cover, theme, visualizer, queue and an optional "Show video" toggle. |
| Accessibility | Keyboard shortcuts, labelled controls, focus-trapped dialogs, contrast-checked themes, reduced-motion support. |

### Keyboard shortcuts

`Space` play/pause · `←` `→` seek 5s · `Shift+←` `Shift+→` previous/next · `↑` `↓` volume · `M` mute · `S` shuffle · `R` repeat · `N` Now Playing · `Esc` close

## Project structure

```
tuneshelf/
├── index.html
├── package.json · vite.config.js · tailwind.config.js · postcss.config.js · netlify.toml
├── .env.example                 # Supabase keys (copy to .env)
├── supabase/schema.sql          # database tables + row-level security
└── src/
    ├── main.jsx · App.jsx       # entry, auth gate, app shell + navigation
    ├── index.css                # Tailwind + animated theme variables
    ├── lib/
    │   ├── youtube.js           # link parsing, oEmbed, thumbnails, IFrame API loader, duration probe
    │   ├── titleCleaner.js      # "Artist - Song (Official Video)" -> { artist, title }
    │   ├── colors.js            # palette extraction, theme generator, contrast helpers
    │   ├── storage.js           # Supabase store + localStorage store (same API)
    │   ├── supabase.js · utils.js
    ├── context/
    │   ├── AuthContext.jsx      # login state (or local mode)
    │   ├── LibraryContext.jsx   # songs + playlists, add/edit/delete, import/export
    │   ├── PlayerContext.jsx    # the YouTube player, queue, shuffle/repeat, Media Session
    │   ├── ToastContext.jsx · UIContext.jsx
    ├── hooks/                   # useSongTheme (applies the theme), useShortcuts
    ├── components/              # PlayerBar, NowPlaying, SongCard, SongMenu, EditSong, AddSong, ...
    └── views/                   # Library, Favorites, Playlists, Settings, AuthScreen
```

## Run it locally

You need Node.js 18+.

```bash
cd tuneshelf
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). With no `.env`, it runs in **local-only mode**: no login, library saved in your browser. That's enough to try everything.

## Turn on login and sync (Supabase)

1. Create a free project at <https://supabase.com>.
2. In the dashboard open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**. This creates the `songs` and `playlists` tables and locks each row to its owner (Row Level Security).
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. Copy `.env.example` to `.env` and fill it in:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. Restart `npm run dev`. You'll see a sign-in screen. Create an account and your library follows you to any device.

The anon key is designed to be public in front-end code; the Row Level Security policies in `schema.sql` are what protect your data. Never put the `service_role` key in this app.

**Email confirmation:** by default Supabase emails a confirmation link on sign-up. For quick personal use you can turn it off under **Authentication → Providers → Email → Confirm email**.

## YouTube API key (optional, not needed)

You chose oEmbed, so **no key is required** and none is used: title, channel and thumbnail come from YouTube's keyless oEmbed endpoint, and duration is read from the player. If you ever want to extend the app to use the YouTube Data API v3 (for example for descriptions or view counts):

1. Go to <https://console.cloud.google.com>, create a project, and enable **YouTube Data API v3**.
2. **APIs & Services → Credentials → Create credentials → API key**, then restrict it to your site's domain and to the YouTube Data API.
3. Put it in `.env` as `VITE_YOUTUBE_API_KEY=...` and call `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=VIDEO_ID&key=...` from `fetchOEmbed` in `src/lib/youtube.js`. (This wiring is not included.)

## Deploy

Push the project to a GitHub repository first. Then pick one.

### Vercel
1. <https://vercel.com> → **Add New → Project** → import the repo. Vite is auto-detected.
2. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. **Deploy.**

### Netlify
1. <https://netlify.com> → **Add new site → Import an existing project** → choose the repo. `netlify.toml` already sets build command `npm run build` and publish directory `dist`.
2. **Site configuration → Environment variables**: add the same two variables.
3. **Deploy.**

### After deploying
In Supabase go to **Authentication → URL Configuration** and set **Site URL** to your live address (for example `https://my-music.vercel.app`) so confirmation emails link to the right place. Env vars are baked in at build time, so redeploy after changing them.

## Things worth knowing

- **Backgrounded playback.** Audio comes from an embedded YouTube iframe. Desktop browsers keep playing in background tabs. Mobile browsers (iOS Safari especially) may pause the embed when the screen locks or the tab is backgrounded. Tuneshelf plays a silent looping sound to help the OS show lock-screen controls, but this can't be guaranteed on every phone.
- **The player is kept out of sight by default.** You asked for a hidden or minimal player. YouTube's developer terms expect the embedded player to remain available to the viewer and prohibit separating audio from video, so for a public deployment keep the player visible (Now Playing → *Show video*), or review those terms first. For personal use this is a low-risk gray area, but it is your call.
- **Some videos won't play.** Owners can disable embedding; Tuneshelf detects this when you add the link and skips to the next song if one fails later.
- **The visualizer is decorative.** Browsers don't let a page analyse audio from a cross-origin iframe, so the bars animate with playback state but do not react to the music.
- **Custom covers** are stored as small JPEGs (about 30-50 KB). In local-only mode the browser limit is roughly 5 MB total.
- **Title guessing** is a heuristic. When it's wrong, use ⋮ → *Edit details & theme* (there's a "Re-guess" button too).

## Scripts

`npm run dev` · `npm run build` (output in `dist/`) · `npm run preview`
