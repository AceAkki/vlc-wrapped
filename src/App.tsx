import { useEffect, useMemo, useRef, useState } from "react";
import { FilePicker } from "./components/FilePicker";
import { Sidebar, Options } from "./components/Sidebar";
import {
  CATEGORIES,
  THEMES,
  state,
  renderCard,
  setRedraw,
} from "./lib/renderer";
import { cleanDatabase } from "./lib/clean";
import { Artists } from "./components/Artists";
import { Aliases, applyAliases, splitArtists } from "./lib/artists";
import { cleanName } from "./lib/clean";
import { build } from "./lib/wrapped";
import { applyFilters, Filters, Track } from "./lib/filter";
import { Explorer } from "./components/Explorer";
import { openDb, readFile, save } from "./lib/db";

const noFilters: Filters = {
  min: 0,
  max: 0,
  hideScores: false,
  excluded: new Set(),
};
const initial: Options = {
  category: "summary",
  theme: Object.keys(THEMES)[0],
  format: "story",
  credit: "collab",
  depth: 5,
  artistCardIdx: 0,
  albumFilter: "qualified",
  artOpacity: 0.38,
  artBlur: 0,
  artScrim: 0.55,
};

export default function App() {
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [view, setView] = useState<"cards" | "tracks" | "artists">("cards");
  const [aliases, setAliases] = useState<Aliases>(() => {
    try {
      return JSON.parse(localStorage.getItem("aliases") || "{}");
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("aliases", JSON.stringify(aliases));
    } catch {
      /* storage blocked */
    }
  }, [aliases]);
  const data = useMemo<any>(() => {
    const kept = tracks && applyFilters(tracks, filters);
    return kept?.length
      ? build(
          kept.map((t) => ({
            ...t,
            artist: applyAliases(cleanName(t.artist ?? ""), aliases),
          })),
        )
      : null;
  }, [tracks, filters, aliases]);
  const artistList = useMemo(() => {
    const plays = new Map<string, number>();
    tracks?.forEach((t) =>
      splitArtists(applyAliases(cleanName(t.artist ?? ""), aliases)).forEach(
        (n) => plays.set(n, (plays.get(n) ?? 0) + t.plays),
      ),
    );
    return [...plays].sort((a, b) => b[1] - a[1]);
  }, [tracks, aliases]);
  const [dbFile, setDbFile] = useState<File | null>(null);
  const [options, setOptions] = useState(initial);
  const [message, setMessage] = useState("");
  const [tick, setTick] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);

  const [images, setImages] = useState<Record<string, string>>({});
  const artists: { name: string }[] =
    (options.credit === "collab" ? data?.artistsCollab : data?.artistsSolo) ??
    [];
  // Each card (and each artist card) keeps its own image
  const imageKey = (id: string) =>
    id === "artist-cards"
      ? `${id}:${artists[options.artistCardIdx]?.name}`
      : id;
  const draw = (c: HTMLCanvasElement, id: string) => {
    const art = images[imageKey(id)] ?? "";
    Object.assign(state, options, {
      data,
      artMode: art ? "custom" : "off",
      customArtDataUrl: art,
    });
    renderCard(c, id);
  };

  useEffect(() => setRedraw(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (data && canvas.current) draw(canvas.current, options.category);
  }, [data, options, images, tick, view]);

  const run = async (label: string, job: () => Promise<string | void>) => {
    setMessage(label);
    try {
      setMessage((await job()) || "");
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const load = (file: File) =>
    run("Reading…", async () => {
      const next = await readFile(file);
      build(next); // fails early with a clear message if nothing was played
      setTracks(next);
      setFilters(noFilters);
      setImages({});
      setDbFile(/\.json$/i.test(file.name) ? null : file);
    });
  const clean = () =>
    run("Cleaning…", async () => {
      const db = await openDb(dbFile!);
      try {
        const n = cleanDatabase(db, aliases);
        save(db.export() as BlobPart, "vlc_media_cleaned.db");
        return `Updated ${n} names. Your original file is unchanged.`;
      } finally {
        db.close();
      }
    });
  const png = (id: string) => {
    const c = document.createElement("canvas");
    draw(c, id);
    c.toBlob((b) => b && save(b, `wrapped-${data.year}-${id}.png`));
  };
  const update = (p: Partial<Options>) => setOptions((o) => ({ ...o, ...p }));
  const picker = <FilePicker onFile={load} />;

  if (!tracks)
    return (
      <main
        className="start"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files[0];
          if (f) load(f);
        }}
      >
        <div className="drop">
          <h1>
            VLC <b>Wrapped</b>
          </h1>
          <p>
            Drop your vlc_media.db or saved .json here. It stays in your
            browser.
          </p>
          {picker}
          <p role="status">{message}</p>
        </div>
      </main>
    );
  return (
    <div className="shell">
      <header>
        <strong className="brand">
          VLC <b>Wrapped</b> {data?.year}
        </strong>
        <nav className="seg">
          {(["cards", "tracks", "artists"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {{ cards: "Cards", tracks: "All tracks", artists: "Artists" }[v]}
            </button>
          ))}
        </nav>
        <div className="actions">
          <details className="menu">
            <summary className="btn">File ▾</summary>
            <div
              onClick={(e) =>
                e.currentTarget.parentElement!.removeAttribute("open")
              }
            >
              {picker}
              <button
                className="btn"
                onClick={() =>
                  save(JSON.stringify({ rows: tracks }), "wrapped.json")
                }
              >
                Export JSON
              </button>
              {dbFile && (
                <button className="btn" onClick={clean}>
                  Download updated .db
                </button>
              )}
            </div>
          </details>
        </div>
      </header>
      {message && (
        <p className="status" role="status">
          {message}
        </p>
      )}
      {view === "artists" ? (
        <Artists
          artists={artistList}
          aliases={aliases}
          onChange={(a) => {
            setAliases(a);
            update({ artistCardIdx: 0 });
          }}
        />
      ) : view === "tracks" ? (
        <Explorer
          tracks={tracks}
          filters={filters}
          onChange={(f) => {
            setFilters(f);
            update({ artistCardIdx: 0 });
          }}
        />
      ) : !data ? (
        <p className="status">
          No tracks match your filters. Change them under All tracks.
        </p>
      ) : (
        <main className="studio">
          <nav className="cards">
            {CATEGORIES.map((c: any) => (
              <button
                key={c.id}
                aria-pressed={options.category === c.id}
                onClick={() => update({ category: c.id })}
              >
                {c.label.replace(/^\d+\s*/, "")}
              </button>
            ))}
          </nav>
          <div className="stage">
            <canvas ref={canvas} />
            <div>
              <button
                className="btn primary"
                onClick={() => png(options.category)}
              >
                Save this card
              </button>
              <button
                className="btn"
                onClick={() =>
                  CATEGORIES.forEach((c: any, i: number) =>
                    setTimeout(() => png(c.id), i * 400),
                  )
                }
              >
                Save all cards
              </button>
            </div>
          </div>
          <Sidebar
            options={options}
            artists={artists}
            set={update}
            image={images[imageKey(options.category)]}
            imageCount={Object.keys(images).length}
            onImage={(url) =>
              setImages((m) => {
                const next = { ...m };
                const k = imageKey(options.category);
                if (url) next[k] = url;
                else delete next[k];
                return next;
              })
            }
            onClearAll={() => setImages({})}
          />
        </main>
      )}
    </div>
  );
}
