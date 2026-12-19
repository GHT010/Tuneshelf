-- Tuneshelf database schema.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.songs (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  video_id       text not null,
  title          text not null,
  artist         text not null default '',
  original_title text not null default '',
  channel        text not null default '',
  thumbnail      text not null default '',
  cover          text,                              -- custom cover (small JPEG data URL) or null
  duration       integer not null default 0,        -- seconds
  favorite       boolean not null default false,
  theme          jsonb not null default '{}'::jsonb, -- {style, bg, accent} overrides
  colors         jsonb,                             -- {dominant, accent} extracted from the cover
  created_at     timestamptz not null default now(),
  unique (user_id, video_id)                        -- no duplicate videos per user
);

create table if not exists public.playlists (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  song_ids   jsonb not null default '[]'::jsonb,    -- ordered array of song ids
  created_at timestamptz not null default now()
);

-- Row Level Security: every user can only see and change their own rows.
alter table public.songs     enable row level security;
alter table public.playlists enable row level security;

drop policy if exists "own songs" on public.songs;
create policy "own songs" on public.songs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own playlists" on public.playlists;
create policy "own playlists" on public.playlists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists songs_user_created_idx on public.songs (user_id, created_at desc);
