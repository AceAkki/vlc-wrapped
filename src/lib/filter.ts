export interface Track { name: string; artist: string | null; album: string | null; dur: number; plays: number; uri: string; [key: string]: unknown }
export interface Filters { min: number; max: number; hideScores: boolean; excluded: Set<Track> }
const SCORE = /\b(bgm|ost|theme|score|instrumental)\b/i;
// min and max are in seconds; max 0 means no upper limit
export const applyFilters = (tracks: Track[], f: Filters) => tracks.filter(t =>
  t.dur / 1000 >= f.min && (!f.max || t.dur / 1000 <= f.max) &&
  !(f.hideScores && SCORE.test(`${t.name} ${t.album ?? ''}`)) && !f.excluded.has(t));
