import { useState } from "react";
import { applyFilters, Filters, Track } from "../lib/filter";

type Props = {
  tracks: Track[];
  filters: Filters;
  onChange: (f: Filters) => void;
};
type Key = "name" | "artist" | "dur" | "plays";
const time = (ms: number) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function Explorer({ tracks, filters, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Key>("plays");
  const [page, setPage] = useState(0);
  const included = new Set(applyFilters(tracks, filters));
  const shown = tracks
    .filter((t) =>
      `${t.name} ${t.artist} ${t.album}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "plays" || sort === "dur"
        ? b[sort] - a[sort]
        : String(a[sort] ?? "").localeCompare(String(b[sort] ?? "")),
    );
  const pages = Math.max(1, Math.ceil(shown.length / 100));
  const toggle = (t: Track) => {
    const excluded = new Set(filters.excluded);
    if (!excluded.delete(t)) excluded.add(t);
    onChange({ ...filters, excluded });
  };
  const seconds = (label: string, key: "min" | "max") => (
    <label>
      {label}{" "}
      <input
        type="number"
        min={0}
        step={10}
        value={filters[key]}
        onChange={(e) => onChange({ ...filters, [key]: +e.target.value })}
      />{" "}
    </label>
  );
  const mins = Math.round(
    [...included].reduce((n, t) => n + t.dur * t.plays, 0) / 60000,
  );
  const presets: [string, number][] = [
    ["Any length", 0],
    ["Over 1 min", 60],
    ["Over 2 min", 120],
    ["Over 3 min", 180],
  ];
  return (
    <main className="explorer">
      <div className="stats">
        {(
          [
            ["Tracks counted", `${included.size} / ${tracks.length}`],
            ["Minutes", mins.toLocaleString()],
            ["Excluded", tracks.length - included.size],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search track, artist or album"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as Key);
            setPage(0);
          }}
        >
          <option value="plays">Most played</option>
          <option value="dur">Longest</option>
          <option value="name">Track A–Z</option>
          <option value="artist">Artist A–Z</option>
        </select>
        <div className="seg">
          {presets.map(([l, v]) => (
            <button
              key={v}
              aria-pressed={filters.min === v}
              onClick={() => onChange({ ...filters, min: v })}
            >
              {l}
            </button>
          ))}
        </div>
        {seconds("Min sec", "min")}
        {seconds("Max sec (0 = none)", "max")}
        <label>
          <input
            type="checkbox"
            checked={filters.hideScores}
            onChange={(e) =>
              onChange({ ...filters, hideScores: e.target.checked })
            }
          />{" "}
          Hide BGM / OST / theme
        </label>
        <button
          className="btn"
          onClick={() =>
            onChange({ min: 0, max: 0, hideScores: false, excluded: new Set() })
          }
        >
          Reset filters
        </button>
      </div>
      <ul>
        {shown.slice(page * 100, page * 100 + 100).map((t, i) => (
          <li key={i} className={included.has(t) ? "" : "off"}>
            <label>
              <input
                type="checkbox"
                checked={!filters.excluded.has(t)}
                onChange={() => toggle(t)}
              />
              <span className="title">
                <b>{t.name}</b>
                <small>
                  {[t.artist, t.album].filter(Boolean).join(" · ") ||
                    "Unknown artist"}
                </small>
              </span>
              <span>{time(t.dur)}</span>
              <span className="plays">{t.plays} plays</span>
            </label>
          </li>
        ))}
      </ul>
      {!shown.length && <p>No tracks match your search.</p>}
      <div className="pager">
        <button
          className="btn"
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>{" "}
        Page {page + 1} of {pages}{" "}
        <button
          className="btn"
          disabled={page >= pages - 1}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </main>
  );
}
