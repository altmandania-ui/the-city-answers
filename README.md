**האתר באוויר:** https://altmandania-ui.github.io/the-city-answers/

לפרסום גרסה חדשה אחרי שינוי: `npm run deploy` (בונה את האתר ומעלה אותו ל־GitHub Pages; לוקח כדקה להתעדכן).
ולשמירת הקוד עצמו ב־GitHub: `git add -A && git commit -m "..." && git push`.

# העיר עונה לילד: the presentation site

## Run it
- `npm install` once, then `npm run dev`, then open the address it prints (usually http://localhost:5173).
- `npm run build` makes the static site in `dist/`.

## Content
- `content/project.md` is the only source. `npm run data` rebuilds `content/data.json` from it (and the squares table in `BRIEF.md`), then checks that every source tag in the data appears exactly in the document.
- Our own choices in the data (ids, layer colours, which square belongs to which scenario step, the order of plain walking squares, the illustrative clock times) are listed and commented at the top of `scripts/build-data.mjs`.

## Where to change things
- Colours: `src/theme.ts`.
- Fonts: put files in `public/fonts`, then set `--font-display`, `--font-hand` and `--font-text` at the top of `src/styles.css`.
- The board's shape: the path `d` in `src/board/layouts.ts` (one for laptop, one for phone). Squares, vignettes and times follow the path.
- Illustrations: `public/illustrations/<id>.svg`. The child token is a placeholder file there now; the vignettes are grey boxes until step 3.

## The 3D walk
- `src/walk/`: opened from a school's page in `#find`. Streets, houses, trees, lamps and school grounds come from the city's GIS and OpenStreetMap, through `server/`.
- `server/data/crossings.json`: painted crossings missing from OpenStreetMap, read by eye from the city's 2026 aerial photo. Crossings are drawn only from these two sources.
- `public/streets/` holds every school's street, prepared in advance so the walk opens at once. To refresh it: `cd server && uv run python -m app.snapshot --all --streets --out ../public/streets`.
- The traffic light of the waiting square is a proposal wherever the city has none; "today" shows the crossing without it.
- Not real data: the timing of the traffic lights, moving cars and people, the colours of houses, windows, balconies and gardens. School gates are estimated from the grounds and the streets.
- The people in `public/people/` are adapted from Microsoft Rocketbox (MIT, see the licence file in that folder).
