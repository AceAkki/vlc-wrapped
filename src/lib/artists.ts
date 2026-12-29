export type Aliases = Record<string, string>; // lowercase spelling -> name to keep
const SEP = /(\s*(?:,|&|;|\bfeat\b\.?|\bft\b\.)\s*)/i;
export const splitArtists = (s: string) => s.split(SEP).filter((_, i) => i % 2 === 0).map(x => x.trim()).filter(Boolean);

export function applyAliases(s: string, aliases: Aliases): string {
  const parts = s.split(SEP), seen = new Set<string>();
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {
    const name = aliases[parts[i].trim().toLowerCase()] ?? parts[i];
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out += (i ? parts[i - 1] : '') + name;
  }
  return out;
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).sort().join(' ');
function similar(a: string, b: string) {
  const x = key(a), y = key(b), n = Math.min(x.length, y.length);
  if (x === y || words(a) === words(b)) return true;
  const limit = n >= 10 ? 2 : n >= 6 ? 1 : 0;
  return limit > 0 && Math.abs(x.length - y.length) <= limit && distance(x, y) <= limit;
}
// names must be sorted by plays, so each group is led by the most played spelling
export function suggest(names: string[]): string[][] {
  const used = new Set<string>();
  return names.flatMap(a => {
    if (used.has(a)) return [];
    const group = names.filter(b => !used.has(b) && (a === b || similar(a, b)));
    if (group.length < 2) return [];
    group.forEach(n => used.add(n));
    return [group];
  });
}
