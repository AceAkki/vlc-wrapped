# VLC Wrapped

Turn your VLC listening history into shareable year-end cards.

**Live app:** [YOUR-SITE-NAME.netlify.app](https://YOUR-SITE-NAME.netlify.app) *(placeholder: replace after deploying)*

---

## 1. Get your `vlc_media.db` file

These steps are for **VLC for Android**.

1. Open VLC and let any media scan finish.
2. Go to **Settings → Advanced**.
3. Tap **Dump media database** (newer versions may call it **Export media database**).
4. Open your phone's file manager. `vlc_media.db` is in the top folder of internal storage.
5. To use a computer, copy the file across by USB or a cloud drive.

The file lists the media VLC has scanned, so treat it as private.

---

## 2. Use the web app

### Open your file
Open the live link, choose **Choose .db or .json**, and pick `vlc_media.db`. You can also drag the file onto the page. It is read in your browser and is not uploaded.

![Start screen](screenshots/01-start.png)

### Make your cards
Pick a card on the left (along the top on phones). On the right, set:

- **Image for this card:** applies to that card only. **Clear all images** removes every one.
- **Theme** and **Size** (9:16, 1:1 or 16:9).
- **List length:** Top 3 to Top 25 (the summary card's columns stop at 10).
- **Artist credits** and **Albums**, on the cards that use them.

Then choose **Save this card** or **Save all cards**. Allow multiple downloads if your browser asks.

![Cards view](screenshots/02-cards.png)

### Filter your tracks
**All tracks** lets you search, sort, set a minimum or maximum length, hide BGM/OST/theme tracks, or untick single tracks. Every card updates to match. Filters reset when you reload.

![All tracks](screenshots/03-all-tracks.png)

### Fix artist typos
In **Artists**, tap the correct spelling in a suggested group to merge the others into it. Check each group first, as similar names can be different people. Use **Merge by hand** for anything else, and **Undo** to reverse a merge. Merges are remembered in this browser.

![Artists view](screenshots/04-artists.png)

### Export
The **File** menu can open another file, **Export JSON** (your track list, to reload later), or **Download updated .db** (artist merges applied and website tags removed).

![File menu](screenshots/05-file-menu.png)

Keep your original database as a backup. Filenames are not changed, and VLC may restore old tags from your audio files if it rescans. The updated database has not yet been tested inside VLC.

### On a phone
<img src="screenshots/06-mobile.png" alt="Phone layout" width="300">

### How the numbers work
VLC stores a play count and last-played date per track, not every play. A track counts toward a year if it was **last** played then, with all its plays. Minutes assume each play ran the full length.

---

## 3. For developers

**Stack:** React 18, TypeScript, Vite, sql.js (SQLite in the browser), Canvas. Requires Node.js 18 or newer.

```bash
npm install
npm run dev       # local development
npm run build     # type-check and build into dist/
npm run preview   # serve the build
```

| Path | Purpose |
|---|---|
| `src/App.tsx` | App state and layout |
| `src/components/` | File picker, settings, track list, artist merging |
| `src/lib/db.ts` | Reading and saving files |
| `src/lib/wrapped.ts` | Stats calculation |
| `src/lib/renderer.ts` | Card drawing (type checking off) |
| `src/lib/clean.ts` | Website tag removal (add new sites to `SITES`) |
| `src/lib/artists.ts` | Typo suggestions and merges |
| `src/lib/filter.ts` | Track filters |
| `public/favicon.svg` | Icon |

### Deploy to Netlify
1. Push the project to GitHub.
2. In Netlify, choose **Add new project → Import an existing project** and select the repository.
3. Set **Build command** to `npm run build` and **Publish directory** to `dist`.
4. Deploy, then replace `YOUR-SITE-NAME` at the top of this file.

To deploy without Git, run `npm run build` and drag the `dist` folder into Netlify Drop.
