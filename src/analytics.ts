import type { Database } from 'sql.js';
import { queryAll } from './useVlcDb';

const META = {
  TITLE: 0,
  ARTIST: 1,
  GENRE: 2,
  ALBUM: 4,
  DATE: 8,
  ALBUM_ARTIST: 23,
} as const;

const TYPE = {
  FILE: 1,
  DIRECTORY: 2,
  DISC: 3,
  STREAM: 4,
  PLAYLIST: 5,
  NODE: 6,
} as const;

type TypeKey = keyof typeof TYPE;

export interface TypeRow {
  type: number;
  count: number;
  duration: number;
  typeName: string;
}

interface RawTypeRow {
  type: number;
  count: number;
  duration: number;
}

export interface ArtistCount { artist: string; count: number; }
export interface GenreCount  { genre: string;  count: number; }
export interface AlbumCount  { album: string;  count: number; }
export interface DecadeRow   { decade: string; count: number; }
export interface MediaRow    { name: string;   duration: number; }

export interface Stats {
  totalMedia?: number;
  totalDurationSec?: number;
  byType?: TypeRow[];
  topArtists?: ArtistCount[];
  topGenres?: GenreCount[];
  topAlbums?: AlbumCount[];
  decades?: DecadeRow[];
  longest?: MediaRow[];
}

export function computeStats(db: Database): Stats {
  const tables = queryAll<{ name: string }>(
    db,
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).map((r) => r.name);
  const has = (t: string) => tables.includes(t);

  const out: Stats = {};

  if (has('Media')) {
    const [nRow] = queryAll<{ n: number }>(
      db,
      'SELECT COUNT(*) AS n FROM Media'
    );
    const [dRow] = queryAll<{ total: number }>(
      db,
      'SELECT COALESCE(SUM(duration),0) AS total FROM Media'
    );
    out.totalMedia = nRow?.n ?? 0;
    out.totalDurationSec = dRow?.total ?? 0;

    out.byType = queryAll<RawTypeRow>(
      db,
      `SELECT type, COUNT(*) AS count, COALESCE(SUM(duration),0) AS duration
       FROM Media GROUP BY type ORDER BY count DESC`
    ).map((r) => ({
      ...r,
      typeName:
        (Object.keys(TYPE) as TypeKey[]).find((k) => TYPE[k] === r.type) ??
        'UNKNOWN',
    }));

    if (has('MediaMetadata')) {
      out.topArtists = queryAll<ArtistCount>(
        db,
        `SELECT m.value AS artist, COUNT(*) AS count
         FROM MediaMetadata m
         WHERE m.type = ? AND m.value <> ''
         GROUP BY m.value ORDER BY count DESC LIMIT 15`,
        [META.ARTIST]
      );
      out.topGenres = queryAll<GenreCount>(
        db,
        `SELECT m.value AS genre, COUNT(*) AS count
         FROM MediaMetadata m
         WHERE m.type = ? AND m.value <> ''
         GROUP BY m.value ORDER BY count DESC LIMIT 15`,
        [META.GENRE]
      );
      out.topAlbums = queryAll<AlbumCount>(
        db,
        `SELECT m.value AS album, COUNT(*) AS count
         FROM MediaMetadata m
         WHERE m.type = ? AND m.value <> ''
         GROUP BY m.value ORDER BY count DESC LIMIT 15`,
        [META.ALBUM]
      );
      out.decades = queryAll<DecadeRow>(
        db,
        `SELECT SUBSTR(m.value,1,3) || '0s' AS decade, COUNT(*) AS count
         FROM MediaMetadata m
         WHERE m.type = ? AND m.value GLOB '[12][0-9][0-9][0-9]*'
         GROUP BY decade ORDER BY decade`,
        [META.DATE]
      );
    }

    out.longest = queryAll<MediaRow>(
      db,
      `SELECT name, duration FROM Media
       WHERE duration > 0 ORDER BY duration DESC LIMIT 10`
    );
  }

  return out;
}