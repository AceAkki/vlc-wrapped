import initSqlJs from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import { SQL_Q } from './wrapped';
import type { Track } from './filter';

export async function openDb(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[18] === 2) bytes[18] = bytes[19] = 1; // WAL header
  const SQL = await initSqlJs({ locateFile: () => wasm });
  return new SQL.Database(bytes);
}
export async function readFile(file: File): Promise<Track[]> {
  if (/\.json$/i.test(file.name)) {
    const json = JSON.parse(await file.text());
    if (!Array.isArray(json.rows)) throw new Error('Use a JSON file saved by this app.');
    return json.rows;
  }
  const db = await openDb(file);
  try {
    const res = db.exec(SQL_Q)[0];
    return res ? res.values.map(v => Object.fromEntries(res.columns.map((c, i) => [c, v[i]])) as unknown as Track) : [];
  } finally { db.close(); }
}
export function save(data: BlobPart, name: string) {
  const url = URL.createObjectURL(new Blob([data]));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
