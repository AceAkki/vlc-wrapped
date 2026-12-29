import { useMemo, useState } from "react";
import { Aliases, suggest } from "../lib/artists";
type Props = {
  artists: [string, number][];
  aliases: Aliases;
  onChange: (a: Aliases) => void;
};

export function Artists({ artists, aliases, onChange }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const [keep, setKeep] = useState("");
  const [query, setQuery] = useState("");
  const groups = useMemo(() => suggest(artists.map((a) => a[0])), [artists]);
  const plays = new Map(artists);
  const merge = (names: string[], into: string) => {
    const next = { ...aliases };
    Object.keys(next).forEach((k) => {
      if (names.includes(next[k])) next[k] = into;
    });
    names.forEach((n) => {
      next[n.toLowerCase()] = into;
    });
    onChange(next);
    setPicked([]);
    setKeep("");
  };
  const targets = [...new Set(Object.values(aliases))];
  const undo = (t: string) =>
    onChange(
      Object.fromEntries(Object.entries(aliases).filter(([, v]) => v !== t)),
    );
  const target = keep.trim() || picked[0];
  return (
    <main className="explorer">
      {targets.length > 0 && (
        <>
          <h2>Your merges</h2>
          <ul>
            {targets.map((t) => (
              <li key={t} className="row">
                <span>
                  <b>{t}</b>
                  <small>
                    {" "}
                    ←{" "}
                    {Object.keys(aliases)
                      .filter((k) => aliases[k] === t && k !== t.toLowerCase())
                      .join(", ")}
                  </small>
                </span>
                <button className="btn" onClick={() => undo(t)}>
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2>Possible typos · {groups.length}</h2>
      <p className="hint">
        Tap the correct spelling. Every other name in that card merges into it.
      </p>
      <div className="groups">
        {groups.map((g) => (
          <div key={g[0]} className="group">
            {g.map((n) => (
              <button key={n} onClick={() => merge(g, n)}>
                <span>{n}</span>
                <small>{plays.get(n)} plays</small>
              </button>
            ))}
          </div>
        ))}
      </div>
      <h2>Merge by hand</h2>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search artists"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <input
          type="search"
          placeholder={picked[0] ? `Keep as: ${picked[0]}` : "Name to keep"}
          value={keep}
          onChange={(e) => setKeep(e.target.value)}
        />
        <button
          className="btn primary"
          disabled={!picked.length || (picked.length < 2 && !keep.trim())}
          onClick={() => merge(picked, target)}
        >
          Merge {picked.length} selected
        </button>
        <div>
          {picked.map((n) => (
            <button
              key={n}
              className="btn"
              onClick={() => setPicked(picked.filter((p) => p !== n))}
            >
              {n} ✕
            </button>
          ))}
        </div>
      </div>
      <ul>
        {artists
          .filter(([n]) => n.toLowerCase().includes(query.toLowerCase()))
          .slice(0, 60)
          .map(([n, p]) => (
            <li key={n} className="row">
              <label>
                <input
                  type="checkbox"
                  checked={picked.includes(n)}
                  onChange={() =>
                    setPicked(
                      picked.includes(n)
                        ? picked.filter((x) => x !== n)
                        : [...picked, n],
                    )
                  }
                />{" "}
                {n}
              </label>
              <span className="plays">{p} plays</span>
            </li>
          ))}
      </ul>
    </main>
  );
}
