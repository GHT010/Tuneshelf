// Turns raw YouTube titles into { artist, title }.
//
//   "Daft Punk - Get Lucky (Official Audio) ft. Pharrell Williams"
//        -> { artist: "Daft Punk, Pharrell Williams", title: "Get Lucky" }
//
// It's a heuristic - the Edit dialog lets you fix anything it gets wrong.

// Words that mark a bracketed group as "junk" ...
const JUNK =
  /\b(official|music video|lyric(s)?|lyrics? video|audio|video|visuali[sz]er|hd|hq|4k|8k|1080p|720p|mv|m\/v|explicit|clean|remaster(ed)?|full (song|audio|video|album)|with lyrics|color coded|vevo|premiere|out now|new)\b/i;
// ... unless it also says something that is part of the song's identity.
const KEEP = /\b(remix|live|acoustic|cover|instrumental|mix|version|edit|session|demo|reprise|slowed|sped|reverb|unplugged)\b/i;
// "feat. X", "ft. X", "featuring X" (as a whole bracket group)
const FEAT_GROUP = /^(?:feat\.?|ft\.?|featuring)\s+(.+)$/i;
// ... or trailing on the string
const FEAT_TRAIL = /\s+(?:feat\.?|ft\.?|featuring)\s+(.+)$/i;
// Trailing, unbracketed junk: "Song - Official Video", "Song Lyrics", "Song HD"
const TRAILING_JUNK =
  /[\s\-–—:|]*\b(official\s+(?:music\s+)?(?:video|audio|lyric\s+video|visuali[sz]er)|(?:lyric|lyrics)(?:\s+video)?|music\s+video|hd|hq|4k)\s*$/i;

const BRACKETS = /(\([^()]*\)|\[[^\[\]]*\]|\{[^{}]*\}|【[^】]*】|「[^」]*」)/g;

function squash(s) {
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Trim stray separators from both ends. Quote characters are only stripped when
 * `quotes` is true, so the `Artist "Title"` pattern can still be recognised first.
 */
function stripEdgePunctuation(s, quotes = true) {
  const edge = quotes ? /^[\s\-–—|:~*"'“”‘’]+|[\s\-–—|:~*"'“”‘’]+$/g : /^[\s\-–—|:~*]+|[\s\-–—|:~*]+$/g;
  return squash(s.replace(edge, ''));
}

/** Remove junk bracket groups and collect featured artists from bracket groups. */
function stripBrackets(input, guests) {
  return input.replace(BRACKETS, (group) => {
    const inner = group.slice(1, -1).trim();
    const feat = inner.match(FEAT_GROUP);
    if (feat) {
      guests.push(feat[1].trim());
      return ' ';
    }
    if (JUNK.test(inner) && !KEEP.test(inner)) return ' ';
    return group; // keep "(Live at Wembley)", "(Remix)", ...
  });
}

/** Channel names like "Adele - Topic" or "TaylorSwiftVEVO" make decent artist fallbacks. */
export function cleanChannel(channel = '') {
  return squash(
    channel
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/VEVO$/i, '')
      .replace(/\s+(official|music|records|channel)$/gi, '')
      .replace(/^official\s+/i, ''),
  );
}

/**
 * @param {string} rawTitle   the YouTube video title
 * @param {string} channel    the uploader / channel name (used when the title has no artist)
 * @returns {{artist: string, title: string}}
 */
export function cleanTitle(rawTitle, channel = '') {
  const original = squash(String(rawTitle ?? ''));
  const guests = [];

  let t = stripBrackets(original, guests);

  // "Song - Artist | Official Video" -> keep only the part before the first pipe
  if (t.includes('|')) t = t.split('|')[0];

  // Unbracketed "ft. X" clutter, and trailing "Official Video" / "Lyrics" / "HD"
  t = t.replace(FEAT_TRAIL, (_m, who) => {
    guests.push(who.trim());
    return '';
  });
  t = t.replace(TRAILING_JUNK, '');
  t = stripEdgePunctuation(t, false);

  let artist = '';
  let title = t;

  // 1) "Artist - Title" (hyphen, en dash or em dash with spaces around it)
  const parts = t.split(/\s[-–—‒―]\s/);
  if (parts.length >= 2) {
    artist = parts[0];
    title = parts.slice(1).join(' - ');
  } else {
    // 2) Artist "Title"  /  Artist 'Title'
    const quoted = t.match(/^(.+?)\s+["“‘'](.+)["”’']$/);
    if (quoted) {
      artist = quoted[1];
      title = quoted[2];
    }
  }

  // A featured artist can also sit on the artist side: "Artist ft. Guest - Title"
  artist = artist.replace(FEAT_TRAIL, (_m, who) => {
    guests.push(who.trim());
    return '';
  });
  title = title.replace(FEAT_TRAIL, (_m, who) => {
    guests.push(who.trim());
    return '';
  });

  artist = stripEdgePunctuation(artist) || cleanChannel(channel);
  title = stripEdgePunctuation(title) || original;

  const uniqueGuests = [...new Set(guests.map(stripEdgePunctuation).filter(Boolean))];
  if (uniqueGuests.length && artist) artist = `${artist}, ${uniqueGuests.join(', ')}`;

  return { artist, title };
}
