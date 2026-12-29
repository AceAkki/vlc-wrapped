// @ts-nocheck
// Canvas drawing ported from the original HTML
let redraw = () => {};
export const setRedraw = fn => { redraw = fn; };
const CATEGORIES = [
  { id: "summary", label: "01 Summary" },
  { id: "minutes", label: "02 Minutes" },
  { id: "totals", label: "03 Totals" },
  { id: "top-artist", label: "04 #1 Artist" },
  { id: "top-album", label: "05 #1 Album" },
  { id: "top-song", label: "06 #1 Song" },
  { id: "artists", label: "07 Artists" },
  { id: "artist-cards", label: "08 Artist Card" },
  { id: "songs", label: "09 Songs" },
  { id: "song-journey", label: "10 Journey" },
  { id: "albums", label: "11 Albums" },
  { id: "genres", label: "12 Genres" },
];

// High-fashion editorial poster palettes: stark paper/ink contrast + single razor-sharp electric accent
const THEMES = {
  vikram: {
    label: "Acid Cone",
    code: "VOL.01 // HIGH-CONTRAST",
    bg: "#09090b",
    slab: "#ff5500",
    slabText: "#09090b",
    surface: "#111115",
    ink: "#f6f6f4",
    muted: "#9a9aa6",
    accent: "#ff5500",
    accent2: "#ffaa55",
    rule: "rgba(255, 255, 255, 0.16)",
    ruleStrong: "#ff5500"
  },
  dude: {
    label: "Volt Paper",
    code: "VOL.02 // SWISS PRINT",
    bg: "#f2efe9",
    slab: "#111111",
    slabText: "#d9ff00",
    surface: "#e6e1d6",
    ink: "#111111",
    muted: "#58554e",
    accent: "#d9ff00",
    accent2: "#111111",
    rule: "rgba(17, 17, 17, 0.18)",
    ruleStrong: "#111111"
  },
  vlc: {
    label: "Cobalt Noir",
    code: "VOL.03 // MONOLITH",
    bg: "#06080f",
    slab: "#2b6cff",
    slabText: "#ffffff",
    surface: "#0d1220",
    ink: "#f3f6ff",
    muted: "#8492b4",
    accent: "#2b6cff",
    accent2: "#7aa7ff",
    rule: "rgba(122, 167, 255, 0.22)",
    ruleStrong: "#2b6cff"
  }
};

const FORMATS = {
  story: { label: "9:16", w: 1080, h: 1920 },
  square: { label: "1:1", w: 1080, h: 1080 },
  wide: { label: "16:9", w: 1920, h: 1080 }
};

const ART_MODES = [
  { id: "auto", label: "Auto" },
  { id: "artist", label: "Artist" },
  { id: "movie", label: "Poster" },
  { id: "custom", label: "Uploaded" },
  { id: "off", label: "Pure Type" }
];

const imageCache = new Map();

const state = {
  category: "summary",
  theme: "vikram",
  format: "story",
  credit: "collab",
  depth: 5,
  artistCardIdx: 0,
  albumFilter: "qualified",
  artMode: "auto",
  artOpacity: 0.38,
  artBlur: 0,
  artScrim: 0.55,
  customArtDataUrl: "",
  data: null
};

function requestImage(url) {
  if (!url) return null;
  if (imageCache.has(url)) {
    const entry = imageCache.get(url);
    return entry.loaded ? entry.img : null;
  }
  const img = new Image();
  if (!url.startsWith("data:")) {
    img.crossOrigin = "anonymous";
  }
  const entry = { img, loaded: false, error: false };
  imageCache.set(url, entry);
  img.onload = () => {
    entry.loaded = true;
    redraw();
  };
  img.onerror = () => {
    entry.error = true;
  };
  img.src = url;
  return null;
}

function resolveBackgroundImage(categoryId) {
  if (state.artMode === "off") return null;

  const artists = getArtists();
  const activeArtist =
    categoryId === "artist-cards"
      ? artists[state.artistCardIdx % artists.length] || artists[0]
      : artists[0];
  const heroAlbum = getHeroAlbum();
  const artCfg = state.data.artwork || {};

  if (state.customArtDataUrl && (state.artMode === "custom" || state.artMode === "auto")) {
    const img = requestImage(state.customArtDataUrl);
    if (img) return img;
  }

  let candidateUrl = "";
  if (state.artMode === "artist") {
    candidateUrl = activeArtist?.imageUrl || artCfg.artistUrl || artCfg.fallbackUrl;
  } else if (state.artMode === "movie") {
    candidateUrl = heroAlbum?.posterUrl || artCfg.movieUrl || artCfg.albumUrl || artCfg.fallbackUrl;
  } else if (state.artMode === "custom") {
    candidateUrl = state.customArtDataUrl || artCfg.fallbackUrl;
  } else {
    if (categoryId === "top-artist" || categoryId === "artists" || categoryId === "artist-cards") {
      candidateUrl = activeArtist?.imageUrl || artCfg.artistUrl || artCfg.fallbackUrl;
    } else {
      candidateUrl = heroAlbum?.posterUrl || artCfg.movieUrl || artCfg.albumUrl || artCfg.fallbackUrl;
    }
  }

  return candidateUrl ? requestImage(candidateUrl) : null;
}

function fmtNum(n, decimals = 0) {
  return Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function getArtists() {
  return state.credit === "collab" ? state.data.artistsCollab : state.data.artistsSolo;
}

function isAlbumQualifying(album) {
  const type = (album.releaseType || "Album").toLowerCase();
  if (type !== "album") return false;
  const total = Math.max(1, Number(album.totalTracks || 1));
  const played = Number(album.tracksPlayed || total);
  return played / total >= 0.7 || played >= 15;
}

function getAlbums() {
  const list = state.data.albums || [];
  if (state.albumFilter === "all") return list;
  const qualified = list.filter(isAlbumQualifying);
  return qualified.length ? qualified : list;
}

function getQualifyingPodcasts() {
  return (state.data.podcasts || []).filter(p => Number(p.minutes) >= 60 && Number(p.episodes) >= 3);
}

function getHeroAlbum() {
  const albums = getAlbums();
  if (state.theme === "dude" && albums.length > 1) return albums[1];
  return albums[0] || { name: "N/A", plays: 0, minutes: 0 };
}

function wrapLines(ctx, text, maxW) {
  const out = [''];
  for (const word of String(text).split(/\s+/)) {
    const next = (out[out.length - 1] + ' ' + word).trim();
    if (ctx.measureText(next).width <= maxW || !out[out.length - 1]) out[out.length - 1] = next;
    else out.push(word);
  }
  return out;
}
// Shrinks the font until the wrapped text fits the box, then draws it
function drawWrapped(ctx, text, x, y, maxW, maxH, size, weight, family) {
  let lines;
  for (;; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = wrapLines(ctx, text, maxW);
    if (size <= 14 || (lines.length * size * 1.08 <= maxH && lines.every(l => ctx.measureText(l).width <= maxW))) break;
  }
  lines.forEach((l, i) => drawTruncated(ctx, l, x, y + size + i * size * 1.08, maxW));
}
// Largest size (with wrapping) that fits the box, vertically centred
function drawName(ctx, text, x, top, maxW, boxH, maxSize, minSize, family) {
  let size = Math.round(Math.max(maxSize, minSize)), lines;
  for (;; size -= 1) {
    ctx.font = `900 ${size}px ${family}`;
    lines = wrapLines(ctx, text, maxW);
    if (size <= minSize || (lines.length * size * 1.12 <= boxH && lines.every(l => ctx.measureText(l).width <= maxW))) break;
  }
  const fit = Math.max(1, Math.floor(boxH / (size * 1.12)));
  if (lines.length > fit) lines = [...lines.slice(0, fit - 1), lines.slice(fit - 1).join(' ')];
  const y = top + (boxH - lines.length * size * 1.12) / 2 + size * 0.92;
  lines.forEach((l, i) => drawTruncated(ctx, l, x, y + i * size * 1.12, maxW));
}
function fitText(ctx, text, maxW, startSize, minSize, weight, family) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxW) return size;
    size -= 2;
  }
  return minSize;
}

function drawTruncated(ctx, text, x, y, maxW) {
  if (ctx.measureText(text).width <= maxW) {
    ctx.fillText(text, x, y);
    return;
  }
  let s = text;
  while (s.length > 3 && ctx.measureText(s + "…").width > maxW) {
    s = s.slice(0, -1);
  }
  ctx.fillText(s + "…", x, y);
}

function drawCoverPhoto(ctx, img, x, y, w, h, opacity, blurPx, tintHex) {
  const iw = img.naturalWidth || img.width || w;
  const ih = img.naturalHeight || img.height || h;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = opacity;
  if (blurPx > 0 && "filter" in ctx) {
    ctx.filter = `blur(${blurPx}px) contrast(1.15) grayscale(0.25)`;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  if (tintHex) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = tintHex;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawPosterGridBackground(ctx, w, h, t, bgImg) {
  // Base paper/obsidian fill
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, w, h);

  // If user uploaded or supplied a real image URL, render it crisp & full-bleed with editorial scrim
  if (bgImg && state.artOpacity > 0) {
    drawCoverPhoto(ctx, bgImg, 0, 0, w, h, state.artOpacity, state.artBlur, t.accent);
    ctx.fillStyle = t.bg === "#f2efe9"
      ? `rgba(242, 239, 233, ${state.artScrim.toFixed(2)})`
      : `rgba(8, 8, 11, ${state.artScrim.toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Swiss architectural 12-column hairline grid (pure typography/print aesthetic, zero vinyl/sparkles)
  ctx.save();
  ctx.strokeStyle = t.rule;
  ctx.lineWidth = 1;
  const m = Math.round(Math.min(w, h) * 0.048);
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);

  const cols = w > h ? 6 : 4;
  const colW = (w - m * 2) / cols;
  for (let c = 1; c < cols; c++) {
    const gx = Math.round(m + c * colW);
    ctx.beginPath();
    ctx.moveTo(gx, m);
    ctx.lineTo(gx, h - m);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRule(ctx, x1, y, x2, color, width = 2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function renderCard(canvas, categoryId, fmtOverride = undefined) {
  const fmt = fmtOverride || FORMATS[state.format];
  const w = fmt.w;
  const h = fmt.h;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  const t = THEMES[state.theme];
  const display = '"Inter", "Helvetica Neue", Arial, sans-serif';
  const mono = '"Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace';
  const bgImg = resolveBackgroundImage(categoryId);

  drawPosterGridBackground(ctx, w, h, t, bgImg);

  const m = Math.round(Math.min(w, h) * 0.048);
  const innerW = w - m * 2;
  const artists = getArtists();
  const songs = state.data.songs || [];
  const albums = getAlbums();
  const genres = state.data.genres || [];
  const topArtist = artists[0] || { name: "N/A", plays: 0, minutes: 0 };
  const heroAlbum = getHeroAlbum();
  const topSong = songs[0] || { name: "N/A", plays: 0 };

  // TOP EDITORIAL MASTHEAD BAR (brutalist slab, zero cartoons)
  const mastH = Math.round(Math.min(w, h) * 0.072);
  ctx.fillStyle = t.slab;
  ctx.fillRect(m, m, innerW, mastH);

  ctx.textBaseline = "middle";
  ctx.fillStyle = t.slabText;
  const mastFont = Math.round(mastH * 0.40);
  ctx.font = `900 ${mastFont}px ${display}`;
  ctx.fillText(`VLC // WRAPPED ${state.data.year}`, m + 24, m + mastH / 2);

  ctx.textAlign = "right";
  ctx.font = `700 ${Math.round(mastH * 0.25)}px ${mono}`;
  ctx.fillText(
    `${t.code} · ${state.credit === "collab" ? "COLLAB" : "SOLO"}`,
    w - m - 24,
    m + mastH / 2
  );
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  const bodyTop = m + mastH;
  const footH = Math.round(Math.min(w, h) * 0.045);
  const bodyH = h - bodyTop - m - footH;

  if (categoryId === "summary") {
    // ASYMMETRIC POSTER SPLIT:
    // Top 42%: Oversized editorial headline block for #1 Artist / #1 Album / #1 Song
    const heroH = bodyH * 0.42;
    const pPad = 28;
    const rows = [
      { tag: "01 / #1 ARTIST", val: topArtist.name, stat: `${fmtNum(topArtist.plays)} PLAYS · ${fmtNum(topArtist.minutes, 0)}M` },
      { tag: "02 / #1 ALBUM", val: heroAlbum.name, stat: `${fmtNum(heroAlbum.plays)} PLAYS · ${fmtNum(heroAlbum.minutes, 0)}M` },
      { tag: "03 / #1 SONG", val: topSong.name, stat: `${fmtNum(topSong.plays)} PLAYS · ${topSong.peakMonth || "2026"}` }
    ];
    const rowH = heroH / 3;
    rows.forEach((r, i) => {
      const ry = bodyTop + i * rowH;
      if (i > 0) drawRule(ctx, m, ry, w - m, t.rule, 1.5);
      ctx.fillStyle = t.accent;
      ctx.font = `800 ${Math.round(rowH * 0.14)}px ${mono}`;
      ctx.fillText(r.tag, m + pPad, ry + rowH * 0.26);

      ctx.textAlign = "right";
      ctx.fillStyle = t.muted;
      ctx.font = `700 ${Math.round(rowH * 0.14)}px ${mono}`;
      ctx.fillText(r.stat, w - m - pPad, ry + rowH * 0.26);
      ctx.textAlign = "left";

      ctx.fillStyle = t.ink;
      drawName(ctx, r.val.toUpperCase(), m + pPad, ry + rowH * 0.32, innerW - pPad * 2, rowH * 0.64, rowH * 0.42, 18, display);
    });

    // Middle 14%: High-contrast telemetry strip
    const stripY = bodyTop + heroH;
    const stripH = bodyH * 0.14;
    ctx.fillStyle = t.surface;
    ctx.fillRect(m, stripY, innerW, stripH);
    drawRule(ctx, m, stripY, w - m, t.ruleStrong, 3);
    drawRule(ctx, m, stripY + stripH, w - m, t.ruleStrong, 3);

    const kpis = [
      { k: "TOTAL MINUTES", v: fmtNum(state.data.totals.minutes, 1) },
      { k: "GENRES", v: `${state.data.totals.genres}` },
      { k: "LEAD GENRE", v: (genres[0]?.name || "OST").split(" ")[0].toUpperCase() }
    ];
    const kW = innerW / 3;
    kpis.forEach((kp, idx) => {
      const kx = m + idx * kW;
      if (idx > 0) {
        ctx.strokeStyle = t.rule;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(kx, stripY + 14);
        ctx.lineTo(kx, stripY + stripH - 14);
        ctx.stroke();
      }
      ctx.fillStyle = t.muted;
      ctx.font = `700 ${Math.round(stripH * 0.15)}px ${mono}`;
      ctx.fillText(kp.k, kx + 22, stripY + stripH * 0.34);

      const fs = fitText(ctx, kp.v, kW - 36, Math.round(stripH * 0.36), 18, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${fs}px ${display}`;
      ctx.fillText(kp.v, kx + 22, stripY + stripH * 0.78);
    });

    // Bottom 44%: 3-column index table (Artists / Songs / Albums)
    const tblY = stripY + stripH;
    const tblH = bodyH - heroH - stripH;
    const rowsN = Math.min(state.depth, 10);
    const cols = [
      { head: `ARTISTS // 01–${String(rowsN).padStart(2, "0")}`, rows: artists.slice(0, rowsN).map(a => a.name) },
      { head: `TRACKS // 01–${String(rowsN).padStart(2, "0")}`, rows: songs.slice(0, rowsN).map(s => s.name) },
      { head: `ALBUMS // 01–${String(rowsN).padStart(2, "0")}`, rows: albums.slice(0, rowsN).map(a => a.name) }
    ];
    const cW = innerW / 3;
    cols.forEach((col, ci) => {
      const cx = m + ci * cW;
      if (ci > 0) {
        ctx.strokeStyle = t.rule;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, tblY);
        ctx.lineTo(cx, tblY + tblH);
        ctx.stroke();
      }
      ctx.fillStyle = t.accent;
      ctx.font = `800 ${Math.round(Math.min(cW * 0.068, 19))}px ${mono}`;
      ctx.fillText(col.head, cx + 20, tblY + 36);
      drawRule(ctx, cx + 20, tblY + 50, cx + cW - 20, t.rule, 1);

      const rStep = (tblH - 64) / rowsN;
      col.rows.forEach((item, ri) => {
        const iy = tblY + 62 + ri * rStep + rStep * 0.55;
        ctx.fillStyle = t.muted;
        ctx.font = `700 ${Math.round(Math.min(rStep * 0.25, 17))}px ${mono}`;
        ctx.fillText(String(ri + 1).padStart(2, "0"), cx + 20, iy);

        const maxTW = cW - 66;
        ctx.fillStyle = t.ink;
        drawName(ctx, item, cx + 52, iy - rStep * 0.55, cW - 66, rStep * 0.94, 24, 13, display);
      });
    });
  } else if (categoryId === "minutes") {
    const pPad = 36;
    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.022)}px ${mono}`;
    ctx.fillText("METRIC 01 // TOTAL LISTENING TIME", m + pPad, bodyTop + 56);

    const mins = fmtNum(state.data.totals.minutes, 1);
    const ms = fitText(ctx, mins, innerW - pPad * 2, Math.round(bodyH * 0.19), 56, "900", display);
    ctx.fillStyle = t.ink;
    ctx.font = `900 ${ms}px ${display}`;
    ctx.fillText(mins, m + pPad, bodyTop + bodyH * 0.30);

    const subSize = Math.round(Math.min(w, h) * 0.022);
    const minsSubY = bodyTop + bodyH * 0.30 + subSize * 2.4;
    ctx.fillStyle = t.muted;
    drawWrapped(ctx, `MINUTES // ${(state.data.totals.minutes / 60).toFixed(1)} HOURS OF LOCAL PLAYBACK`, m + pPad, minsSubY, innerW - pPad * 2, subSize * 2.5, subSize, 700, mono);

    const gridTop = Math.max(bodyTop + bodyH * 0.44, minsSubY + subSize * 3.8);
    const gridH = Math.max(120, bodyTop + bodyH - gridTop);
    drawRule(ctx, m, gridTop, w - m, t.ruleStrong, 3);

    const cells = [
      { k: "UNIQUE TRACKS", v: fmtNum(state.data.totals.tracks) },
      { k: "ARTISTS PLAYED", v: fmtNum(state.data.totals.artists) },
      { k: "ALBUMS ROTATED", v: fmtNum(state.data.totals.albums) },
      { k: "GENRES INDEXED", v: fmtNum(state.data.totals.genres) }
    ];
    const cw = innerW / 2;
    const ch = gridH / 2;
    cells.forEach((cell, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = m + col * cw;
      const cy = gridTop + row * ch;
      if (col === 1) {
        ctx.strokeStyle = t.rule;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, gridTop);
        ctx.lineTo(cx, gridTop + gridH);
        ctx.stroke();
      }
      if (row === 1) drawRule(ctx, m, cy, w - m, t.rule, 1.5);

      ctx.fillStyle = t.muted;
      ctx.font = `700 ${Math.round(Math.min(ch * 0.11, 24))}px ${mono}`;
      ctx.fillText(cell.k, cx + pPad, cy + ch * 0.28);

      const vs = fitText(ctx, cell.v, cw - pPad * 2, Math.round(Math.min(ch * 0.36, 110)), 24, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${vs}px ${display}`;
      ctx.fillText(cell.v, cx + pPad, cy + ch * 0.74);
    });
  } else if (categoryId === "totals") {
    const pPad = 36;
    const rows = [
      { tag: "01 // MINUTES STREAMED", val: fmtNum(state.data.totals.minutes, 1) },
      { tag: "02 // TOTAL PLAY EVENTS", val: fmtNum(state.data.totals.plays) },
      { tag: "03 // DISTINCT FILES", val: fmtNum(state.data.totals.tracks) }
    ];
    const rH = bodyH / 3;
    rows.forEach((r, idx) => {
      const ry = bodyTop + idx * rH;
      if (idx > 0) drawRule(ctx, m, ry, w - m, t.ruleStrong, 2);
      ctx.fillStyle = t.accent;
      ctx.font = `800 ${Math.round(rH * 0.09)}px ${mono}`;
      ctx.fillText(r.tag, m + pPad, ry + rH * 0.26);

      const vs = fitText(ctx, r.val, innerW - pPad * 2, Math.round(rH * 0.52), 48, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${vs}px ${display}`;
      ctx.fillText(r.val, m + pPad, ry + rH * 0.80);
    });
  } else if (categoryId === "top-artist" || categoryId === "top-album" || categoryId === "top-song") {
    const pPad = 36;
    let kicker = "RANK #01 // ARTIST OF THE YEAR";
    let subject = topArtist.name;
    let bigMetric = `${fmtNum(topArtist.plays)} PLAYS`;
    let subMetric = `${fmtNum(topArtist.minutes, 1)} MINUTES · ${topArtist.percentile || "TOP 0.4%"}`;

    if (categoryId === "top-album") {
      kicker = "RANK #01 // QUALIFYING ALBUM";
      subject = heroAlbum.name;
      bigMetric = `${fmtNum(heroAlbum.plays)} PLAYS`;
      subMetric = `${fmtNum(heroAlbum.minutes, 1)} MINUTES · ${heroAlbum.tracksPlayed || heroAlbum.totalTracks}/${heroAlbum.totalTracks} TRACKS`;
    } else if (categoryId === "top-song") {
      kicker = "RANK #01 // MOST REPLAYED TRACK";
      subject = topSong.name;
      bigMetric = `${fmtNum(topSong.plays)} PLAYS`;
      subMetric = `${(topSong.artist || "").toUpperCase()} · PEAK ${topSong.peakMonth || "2026"}`;
    }

    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.024)}px ${mono}`;
    ctx.fillText(kicker, m + pPad, bodyTop + 62);

    ctx.fillStyle = t.ink;
    drawWrapped(ctx, subject.toUpperCase(), m + pPad, bodyTop + 90, innerW - pPad * 2, bodyH * 0.68 - 120, Math.round(bodyH * 0.135), 900, display);

    const footerBlockY = bodyTop + bodyH * 0.68;
    ctx.fillStyle = t.slab;
    ctx.fillRect(m, footerBlockY, innerW, bodyH - bodyH * 0.68);

    ctx.fillStyle = t.slabText;
    const bms = fitText(ctx, bigMetric, innerW - pPad * 2, Math.round(bodyH * 0.10), 32, "900", display);
    ctx.font = `900 ${bms}px ${display}`;
    ctx.fillText(bigMetric, m + pPad, footerBlockY + (bodyH - bodyH * 0.68) * 0.48);

    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.022)}px ${mono}`;
    drawWrapped(ctx, subMetric, m + pPad, footerBlockY + (bodyH - bodyH * 0.68) * 0.58, innerW - pPad * 2, (bodyH - bodyH * 0.68) * 0.36, Math.round(Math.min(w, h) * 0.022), 700, mono);
  } else if (categoryId === "artist-cards") {
    const pPad = 32;
    const a = artists[state.artistCardIdx % artists.length] || topArtist;

    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.021)}px ${mono}`;
    ctx.fillText(
      `SPEC SHEET #0${(state.artistCardIdx % artists.length) + 1} // ${a.percentile || "TOP LISTENER"}`,
      m + pPad,
      bodyTop + 50
    );

    const ns = fitText(ctx, a.name.toUpperCase(), innerW - pPad * 2, Math.round(bodyH * 0.095), 30, "900", display);
    ctx.fillStyle = t.ink;
    ctx.font = `900 ${ns}px ${display}`;
    drawTruncated(ctx, a.name.toUpperCase(), m + pPad, bodyTop + 135, innerW - pPad * 2);

    const power = Number(a.listeningPower || 750);
    const meterY = bodyTop + 170;
    drawRule(ctx, m, meterY, w - m, t.ruleStrong, 2);

    ctx.fillStyle = t.muted;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.02)}px ${mono}`;
    ctx.fillText("LISTENING POWER INDEX", m + pPad, meterY + 38);

    ctx.textAlign = "right";
    ctx.fillStyle = t.accent;
    ctx.font = `900 ${Math.round(Math.min(w, h) * 0.028)}px ${mono}`;
    ctx.fillText(`${power} / 1000`, w - m - pPad, meterY + 38);
    ctx.textAlign = "left";

    const barW = innerW - pPad * 2;
    ctx.fillStyle = t.rule;
    ctx.fillRect(m + pPad, meterY + 54, barW, 14);
    ctx.fillStyle = t.accent;
    ctx.fillRect(m + pPad, meterY + 54, Math.max(16, barW * Math.min(1, power / 1000)), 14);

    const specs = [
      ["FIRST STREAM", a.firstStream || "2026"],
      ["SIGNATURE TRACK", a.topTrack || "—"],
      ["UNIQUE FILES", `${a.distinctTracks || 0} TRACKS`],
      ["ACTIVE DAYS", `${a.distinctDays || 0} DAYS`],
      ["GLOBAL STANDING", `${a.globalRank || "—"} (${a.percentile || "—"})`]
    ];
    const sTop = meterY + 95;
    const sBottom = bodyTop + bodyH - 135;
    const sStep = (sBottom - sTop) / specs.length;
    specs.forEach(([k, v], i) => {
      const sy = sTop + i * sStep;
      drawRule(ctx, m, sy, w - m, t.rule, 1);
      ctx.fillStyle = t.muted;
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.019)}px ${mono}`;
      ctx.fillText(k, m + pPad, sy + sStep * 0.62);

      ctx.textAlign = "right";
      ctx.fillStyle = t.ink;
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.023)}px ${display}`;
      drawTruncated(ctx, v.toUpperCase(), w - m - pPad, sy + sStep * 0.62, innerW * 0.55);
      ctx.textAlign = "left";
    });

    const qY = sBottom;
    ctx.fillStyle = t.surface;
    ctx.fillRect(m, qY, innerW, bodyTop + bodyH - qY);
    drawRule(ctx, m, qY, w - m, t.ruleStrong, 2);
    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.017)}px ${mono}`;
    ctx.fillText("ARTIST DISPATCH //", m + pPad, qY + 34);
    ctx.fillStyle = t.ink;
    ctx.font = `600 ${Math.round(Math.min(w, h) * 0.020)}px ${display}`;
    drawTruncated(ctx, `"${a.thankYouClip || "Thanks for listening."}"`, m + pPad, qY + 76, innerW - pPad * 2);
  } else if (categoryId === "song-journey") {
    const pPad = 32;
    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.022)}px ${mono}`;
    ctx.fillText("TIMELINE // 2026 TRACK ARC", m + pPad, bodyTop + 50);

    const journey = state.data.songJourney || [];
    const jTop = bodyTop + 72;
    const podiumReserve = Math.max(240, bodyH * 0.38);
    const jH = Math.max(150, bodyTop + bodyH - podiumReserve - jTop);
    drawRule(ctx, m, jTop, w - m, t.ruleStrong, 2);
    const jW = innerW / Math.max(1, journey.length);
    journey.forEach((step, i) => {
      const jx = m + i * jW;
      if (i > 0) {
        ctx.strokeStyle = t.rule;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(jx, jTop);
        ctx.lineTo(jx, jTop + jH);
        ctx.stroke();
      }
      ctx.fillStyle = t.accent;
      ctx.font = `900 ${Math.round(Math.min(jW * 0.20, 32))}px ${display}`;
      ctx.fillText(step.quarter, jx + 16, jTop + 44);

      const ss = fitText(ctx, step.song.toUpperCase(), jW - 30, 22, 12, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${ss}px ${display}`;
      drawTruncated(ctx, step.song.toUpperCase(), jx + 16, jTop + jH * 0.54, jW - 30);

      ctx.fillStyle = t.muted;
      ctx.font = `600 ${Math.round(Math.min(jW * 0.095, 14))}px ${mono}`;
      drawTruncated(ctx, step.note || "", jx + 16, jTop + jH - 20, jW - 30);
    });

    const pTop = jTop + jH;
    drawRule(ctx, m, pTop, w - m, t.ruleStrong, 3);
    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.020)}px ${mono}`;
    ctx.fillText("PODIUM // TOP 3 TRACKS", m + pPad, pTop + 36);

    const top3 = songs.slice(0, 3);
    const listTop = pTop + 52;
    const rStep = Math.max(44, (bodyTop + bodyH - listTop) / 3);
    top3.forEach((s, i) => {
      const ry = listTop + i * rStep;
      if (i > 0) drawRule(ctx, m, ry, w - m, t.rule, 1);
      const rankSize = Math.round(Math.min(rStep * 0.42, 34));
      ctx.fillStyle = t.accent;
      ctx.font = `900 ${rankSize}px ${mono}`;
      ctx.fillText(`0${i + 1}`, m + pPad, ry + rStep * 0.64);

      const rightLabel = `${fmtNum(s.plays)} · ${s.peakMonth || "2026"}`;
      ctx.textAlign = "right";
      ctx.fillStyle = t.muted;
      const metaSize = Math.round(Math.min(rStep * 0.24, 18));
      ctx.font = `700 ${metaSize}px ${mono}`;
      ctx.fillText(rightLabel, w - m - pPad, ry + rStep * 0.62);
      const rightW = ctx.measureText(rightLabel).width + 24;
      ctx.textAlign = "left";

      const leftX = m + pPad + 86;
      const maxTW = Math.max(80, w - m - pPad - rightW - leftX);
      const ns = fitText(ctx, s.name.toUpperCase(), maxTW, Math.round(Math.min(rStep * 0.36, 28)), 14, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${ns}px ${display}`;
      drawTruncated(ctx, s.name.toUpperCase(), leftX, ry + rStep * 0.63, maxTW);
    });
  } else if (categoryId === "genres") {
    const pPad = 32;
    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.022)}px ${mono}`;
    ctx.fillText("TAXONOMY // GENRE DISTRIBUTION", m + pPad, bodyTop + 50);

    const gTop = bodyTop + 76;
    const step = (bodyH - 76) / Math.max(1, Math.min(state.depth, genres.length));
    genres.slice(0, state.depth).forEach((g, i) => {
      const gy = gTop + i * step;
      drawRule(ctx, m, gy, w - m, t.rule, 1.5);

      // Proportional background color bar
      ctx.fillStyle = t.surface;
      ctx.fillRect(m, gy + 1, innerW * (Number(g.share || 0) / 100) * 1.8, step - 2);

      ctx.fillStyle = t.accent;
      ctx.font = `900 ${Math.round(Math.min(step * 0.42, 46))}px ${mono}`;
      ctx.fillText(`${g.share}%`, m + pPad, gy + step * 0.60);

      const tx = m + 175;
      const maxTW = innerW - 210;
      const ns = fitText(ctx, g.name.toUpperCase(), maxTW, Math.round(Math.min(step * 0.30, 32)), 16, "900", display);
      ctx.fillStyle = t.ink;
      ctx.font = `900 ${ns}px ${display}`;
      drawTruncated(ctx, g.name.toUpperCase(), tx, gy + step * 0.48, maxTW);

      ctx.fillStyle = t.muted;
      ctx.font = `600 ${Math.round(Math.min(step * 0.16, 17))}px ${mono}`;
      if (step >= 70)       drawTruncated(ctx, `${g.subBreakdown || ""} · ${fmtNum(g.minutes, 0)} MIN`, tx, gy + step * 0.76, maxTW);
    });
  
  
  } else {
    // Ranked index tables: Artists / Songs / Albums
    const pPad = 32;
    let heading = "INDEX // TOP ARTISTS";
    let entries = [];
    if (categoryId === "artists") {
      heading = `INDEX // TOP ${state.depth} ARTISTS`;
      entries = artists.slice(0, state.depth).map(a => ({
        name: a.name,
        right: `${fmtNum(a.plays)} PLAYS · ${fmtNum(a.minutes, 0)}M`,
        weight: a.plays
      }));
    } else if (categoryId === "songs") {
      heading = `INDEX // TOP ${Math.min(state.depth, songs.length)} SONGS`;
      entries = songs.slice(0, state.depth).map((s, idx) => ({
        name: s.name,
        right: `${s.plays ? fmtNum(s.plays) + " PLAYS" : "#" + (idx + 1)}`,
        weight: s.plays || Math.max(40, 100 - idx * 14)
      }));
    } else {
      heading = state.albumFilter === "qualified" ? "INDEX // QUALIFYING ALBUMS" : "INDEX // ALL ALBUMS";
      entries = albums.slice(0, state.depth).map(a => {
        const cov = a.totalTracks ? Math.round(((a.tracksPlayed || a.totalTracks) / a.totalTracks) * 100) : 100;
        return {
          name: a.name,
          right: `${fmtNum(a.plays)} PLAYS · ${cov}%`,
          weight: a.plays
        };
      });
    }

    ctx.fillStyle = t.accent;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.022)}px ${mono}`;
    ctx.fillText(heading, m + pPad, bodyTop + 48);

    const tTop = bodyTop + 72;
    const step = (bodyH - 72) / Math.max(1, entries.length);
    const maxW = Math.max(...entries.map(e => e.weight), 1);

    entries.forEach((e, i) => {
      const ry = tTop + i * step;
      drawRule(ctx, m, ry, w - m, t.rule, 1.5);

      // Subtle proportional left-to-right progress block
      ctx.fillStyle = t.surface;
      ctx.fillRect(m, ry + 1, innerW * (e.weight / maxW), step - 2);

      const numSize = Math.round(Math.min(step * 0.36, 36));
      ctx.fillStyle = t.accent;
      ctx.font = `900 ${numSize}px ${mono}`;
      ctx.fillText(String(i + 1).padStart(2, "0"), m + pPad, ry + step * 0.62);

      ctx.textAlign = "right";
      ctx.fillStyle = t.muted;
      const metaSize = Math.round(Math.max(11, Math.min(step * 0.20, 20)));
      ctx.font = `700 ${metaSize}px ${mono}`;
      ctx.fillText(e.right, w - m - pPad, ry + step * 0.60);
      ctx.textAlign = "left";

      const leftX = m + pPad + numSize * 1.75;
      const maxTW = innerW - (leftX - m) - ctx.measureText(e.right).width - pPad - 24;
      ctx.fillStyle = t.ink;
      drawName(ctx, e.name.toUpperCase(), leftX, ry + 3, maxTW, step - 6, Math.min(step * 0.45, 36), Math.min(18, step * 0.4), display);
    });
  }

  // BOTTOM REGISTRATION FOOTER
  const footY = h - m - footH;
  drawRule(ctx, m, footY, w - m, t.ruleStrong, 2);
  ctx.fillStyle = t.muted;
  ctx.font = `700 ${Math.round(footH * 0.36)}px ${mono}`;
  ctx.fillText(`VLC MEDIA PLAYER · LOCAL DB RECAP`, m + 16, footY + footH * 0.66);

  ctx.textAlign = "right";
  ctx.fillText(`${state.data.year} EDITION`, w - m - 16, footY + footH * 0.66);
  ctx.textAlign = "left";
}


export { CATEGORIES, THEMES, FORMATS, state, renderCard };
