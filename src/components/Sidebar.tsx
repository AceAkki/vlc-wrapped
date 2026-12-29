import { THEMES, FORMATS } from "../lib/renderer";
export interface Options {
  category: string;
  theme: string;
  format: string;
  credit: string;
  depth: number;
  artistCardIdx: number;
  albumFilter: string;
  artOpacity: number;
  artBlur: number;
  artScrim: number;
}
type Props = {
  options: Options;
  artists: { name: string }[];
  set: (p: Partial<Options>) => void;
  image?: string;
  imageCount: number;
  onImage: (url?: string) => void;
  onClearAll: () => void;
};

export function Sidebar({
  options: o,
  artists,
  set,
  image,
  imageCount,
  onImage,
  onClearAll,
}: Props) {
  const seg = (
    label: string,
    key: keyof Options,
    items: [string | number, string][],
  ) => (
    <section>
      <h2>{label}</h2>
      <div className="seg">
        {items.map(([v, t]) => (
          <button
            key={v}
            aria-pressed={o[key] === v}
            onClick={() => set({ [key]: v })}
          >
            {t}
          </button>
        ))}
      </div>
    </section>
  );
  const range = (
    label: string,
    key: "artOpacity" | "artBlur" | "artScrim",
    max: number,
  ) => (
    <label className="range">
      {label}
      <input
        type="range"
        min={0}
        max={max}
        step={max / 100}
        value={o[key]}
        onChange={(e) => set({ [key]: +e.target.value })}
      />
    </label>
  );
  const c = o.category;
  return (
    <aside className="panel">
      <section>
        <h2>Image for this card</h2>
        <label className="btn wide">
          {image ? "Replace image" : "Add image"}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const r = new FileReader();
                r.onload = () => onImage(r.result as string);
                r.readAsDataURL(f);
              }
              e.target.value = "";
            }}
          />
        </label>
        {image && (
          <>
            {range("Opacity", "artOpacity", 0.95)}
            {range("Blur", "artBlur", 20)}
            {range("Darken", "artScrim", 0.9)}
            <button className="btn wide" onClick={() => onImage()}>
              Remove from this card
            </button>
          </>
        )}
        <button
          className="btn wide danger"
          disabled={!imageCount}
          onClick={onClearAll}
        >
          Clear all images ({imageCount})
        </button>
      </section>
      <section>
        <h2>Theme</h2>
        <div className="swatches">
          {Object.entries(THEMES as Record<string, any>).map(([k, t]) => (
            <button
              key={k}
              title={t.label}
              aria-label={t.label}
              aria-pressed={o.theme === k}
              style={{
                background: `linear-gradient(135deg, ${t.bg} 50%, ${t.slab} 50%)`,
              }}
              onClick={() => set({ theme: k })}
            />
          ))}
        </div>
      </section>
      {seg(
        "Size",
        "format",
        Object.entries(FORMATS as Record<string, any>).map(([k, f]) => [
          k,
          f.label ?? k,
        ]),
      )}
      {["artists", "songs", "albums", "genres", "summary"].includes(c) &&
        seg(
          "List length",
          "depth",
          [3, 5, 10, 15, 20, 25].map(
            (n) => [n, `Top ${n}`] as [number, string],
          ),
        )}
      {["summary", "top-artist", "artists", "artist-cards"].includes(c) &&
        seg("Artist credits", "credit", [
          ["collab", "With collabs"],
          ["solo", "Solo only"],
        ])}
      {["albums", "top-album"].includes(c) &&
        seg("Albums", "albumFilter", [
          ["qualified", "Mostly played"],
          ["all", "All"],
        ])}
      {c === "artist-cards" && (
        <section>
          <h2>Artist</h2>
          <select
            value={o.artistCardIdx}
            onChange={(e) => set({ artistCardIdx: +e.target.value })}
          >
            {artists.map((a, i) => (
              <option key={a.name} value={i}>
                {i + 1}. {a.name}
              </option>
            ))}
          </select>
        </section>
      )}
    </aside>
  );
}
