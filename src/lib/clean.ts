import type { Database } from 'sql.js';
import { applyAliases, Aliases } from './artists';
// Add new sites here
const SITES = 'masstamili?an|isongs|5?starmusiq|vmusiq|downloadsouthmp3|pendu-?jatt|kannadamasti|musiqin|naasong|maango|myandhramp3|andhrulamusic|bgmsquad|spotidown|isaimini|pagalworld|mp3chetta|sunmusiq|my3songs|yt5s|snapsave';
const TLD = '(?:com|so|se|net|org|info|xyz|dev|app|life|pro|in|io|fm|co|me)\\b';
const KNOWN = new RegExp(`(?:www\\.)?(?:${SITES})(?:\\.${TLD})?`, 'gi');
const OTHER = new RegExp(`(?:www\\.[\\w-]+\\.${TLD})|(?:[\\[(]|\\s[-|]\\s)\\s*[\\w-]+\\.(?:com|net|org|info|xyz)\\b\\s*[\\])]?`, 'gi');
export function cleanName(s: string): string {
  const ext = s.match(/\.(mp3|m4a|flac|wav|ogg|opus|aac|mp4|mkv)$/i)?.[0] ?? '';
  const stem = s.slice(0, s.length - ext.length);
  const out = stem.replace(KNOWN, '').replace(OTHER, '');
  if (out === stem) return s;
  const tidy = out.replace(/[\s\-_]*\d{2,3}\s?kbps/gi, '').replace(/[\[(]\s*[\])]/g, '').replace(/\s{2,}/g, ' ').replace(/^[\s\-–|:_]+|[\s\-–|:_]+$/g, '');
  return tidy ? tidy + ext : '';
}
type Row = [number, string];
const rows = (db: Database, q: string) => (db.exec(q)[0]?.values ?? []) as unknown as Row[];

export function cleanDatabase(db: Database, aliases: Aliases = {}): number {
  let changed = 0;
  db.run('PRAGMA foreign_keys=OFF; BEGIN');
  for (const [table, id, col, fts] of [['Media', 'id_media', 'title', ''], ['Album', 'id_album', 'title', 'AlbumFts'], ['Folder', 'id_folder', 'name', ''], ['MediaGroup', 'id_group', 'name', ''], ['Playlist', 'id_playlist', 'name', '']]) {
    for (const [key, old] of rows(db, `SELECT ${id},${col} FROM ${table} WHERE ${col} IS NOT NULL`)) {
      const next = cleanName(old);
      if (next === old || !next) continue;
      db.run(`UPDATE ${table} SET ${col}=? WHERE ${id}=?`, [next, key]);
      if (fts) db.run(`UPDATE ${fts} SET ${col}=? WHERE rowid=?`, [next, key]);
      changed++;
    }
  }
  // Artist and genre names are unique, so names that become identical are merged
  for (const [table, id, fk, fallback] of [['Artist', 'id_artist', 'artist_id', 1], ['Genre', 'id_genre', 'genre_id', null]] as const) {
    const all = rows(db, `SELECT ${id},name FROM ${table} WHERE name IS NOT NULL`);
    const fix = (s: string) => table === 'Artist' ? applyAliases(cleanName(s), aliases) : cleanName(s);
    const keep = new Map<string, number>();
    all.forEach(([key, name]) => { if (fix(name).toLowerCase() === name.toLowerCase()) keep.set(name.toLowerCase(), key); });
    for (const [key, old] of all) {
      const next = fix(old);
      if (next === old) continue;
      changed++;
      const target = next ? keep.get(next.toLowerCase()) : fallback;
      if (next && (target === undefined || target === key)) {
        keep.set(next.toLowerCase(), key);
        db.run(`UPDATE ${table} SET name=? WHERE ${id}=?`, [next, key]);
        db.run(`UPDATE ${table}Fts SET name=? WHERE rowid=?`, [next, key]);
        continue;
      }
      const to = target ?? null;
      db.run(`UPDATE Media SET ${fk}=? WHERE ${fk}=?`, [to, key]);
      if (table === 'Artist') {
        db.run('UPDATE Album SET artist_id=? WHERE artist_id=?', [to, key]);
        db.run('INSERT OR IGNORE INTO MediaArtistRelation SELECT media_id,? FROM MediaArtistRelation WHERE artist_id=?', [to, key]);
        db.run('DELETE FROM MediaArtistRelation WHERE artist_id=?', [key]);
      }
      db.run(`DELETE FROM ${table} WHERE ${id}=?`, [key]);
    }
  }
  db.run('COMMIT');
  return changed;
}
