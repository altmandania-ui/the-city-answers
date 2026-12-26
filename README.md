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
- `public/streets-more/` holds what is known of the houses (year, open ground floor, preserved) and of the signs (one-way, stop, bus stops). To refresh: `cd server && uv run python -m app.houses --all --out ../public/streets-more` and the same with `app.signposts`. The walk works without them.
- The walk begins at the door of a real house (`src/walk/home.ts`): its number and street are the city's own address.
- The traffic light of the waiting square is a proposal wherever the city has none; "today" shows the crossing without it.
- Each installation is built in `src/walk/stations/` with real materials (`matter.ts`) and CC0 scans (`props.ts`, `public/props`), and answers a dragged finger (`Kit.hold`). Its explanation opens over the street (`StationPage.tsx`). A proposed light also has lamps for the cars (`carlight.ts`), which they obey; `blooms.ts` puts the metal flowers on the garden walls of the whole way; `bag.ts` sews the schoolbags.
- The hour (`src/walk/air.ts`) puts the sun where it stands in Tel Aviv on 1 September; `film.ts` is the camera (contact shadows, glow, sun rays, colour); `fold.ts` folds the city and carries the waves. Folding moves only the picture: the plan and the shadows stay flat.
- Loading: `light.ts` flies over a light model of the neighbourhood while the street is built; `cells.ts` cuts the street into squares and draws in full only those near the child ("פירוט מלא" draws all of them). The way of ארנון opens with a film instead (`public/film/30015.mp4`, and `-tall` for phones): it is taken in the street itself, so it has to be taken again whenever the street changes.
- `more.ts` lays more of the catalog along one walk, each where its own rule is met; `works.ts` fills the city's building sites; `owls.ts` is the owl of the resident's window (only there, one owl); `cats.ts` the street cats; `noise.ts` the street sound (`public/sound`).
- Schools: ארנון (`src/walk/schools/arnon.ts`) and כוכב הצפון (`kohav.ts`) are drawn after photographs and plans that were only looked at; the others are city outlines with drawn facades. What is a guess is said under "מה אמיתי כאן".
- The small true things of ארנון (`server/app/facts.py` → `facts` in `public/streets/30015.json`, `src/walk/signs.ts`): paid parking signs with zone and hours, kerb paint by the rules of parking (not seen paint; an edge without a rule stays plain), bins per house, wood and iron poles, addresses on site boards, bus lines. Run `app.facts` again after `app.snapshot`.
- The shade (`src/walk/open.ts`): how much sky each spot sees, from the real heights of the houses and the trees; `film.ts` lays it over the street.
- The opening film of ארנון (`public/film/30015*`) is filmed from the street itself, so film it again after any change to how the street looks.
- Not real data: the timing of the traffic lights, which windows are lit, moving cars and people, the colours of houses, windows, balconies and gardens, the kinds of paving, bins and most benches; crossing, children and one-way signs stand where the rule puts them. School gates are estimated from the grounds and the streets.
- The people in `public/people/` are adapted from Microsoft Rocketbox (MIT, see the licence file in that folder). `wardrobe.ts` dresses each of them differently (clothes, hair, skin tone, build, hats); only the girl keeps her own clothes. Cars never change size: `life.ts` moves one to the other end of its street only while nobody looks.
