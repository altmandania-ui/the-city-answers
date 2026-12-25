# School walk planner (the backend of the "any school" page)

Type the name of any Tel Aviv school, get a plan: the map around it and the catalog items we suggest there, each at real
places found in the city's data.

## Run it

From the project's root: `npm run api`. That is the same as

    cd server && uv run uvicorn app.main:app --port 8787 --reload

The first run installs the Python packages into `server/.venv` (Python 3.12, `uv`). The server listens on
http://localhost:8787 and accepts calls from the site's dev servers (ports 5181 and 5173) and from the published site.

Tests (no network; they replay small recorded files in `tests/fixtures/`): `cd server && uv run pytest`.

## Endpoints

- `GET /api/health` gives `{ "ok": true }`.
- `GET /api/schools?q=<text>` gives `{ schools: [{ id, name, street, house, stage, kind, known, approx }] }`. With no `q`,
  every school by name. `known` is the slug of the school's hand-made map, for the six schools that have one.
  The search: every typed word must be found, in any order, in the name, the street or the house number (a number must be
  the whole house number). Quotes, hyphens, niqqud and final-letter forms are ignored, and a leading "בית ספר", "בי״ס",
  "ביה״ס" is dropped. Names that start with the text come first, then names that hold every word, then the rest.
  Only when nothing matches, schools that match with small misspellings are given instead (1 slip in a word of 4 letters
  or more, 2 in a word of 7 or more, against the start of a word), each marked `approx: true`.
- `GET /api/schools/{id}/plan` gives the plan: `school`, `frame`, `base` (blocks, buildings, green areas, streets, street
  labels, trees), `places`, `suggestions`, `unplaced`, `notes`, `missing`, `sources`. The exact shape is in `app/models.py`.
  It answers 404 for an id that is not in the city's list, and 503 only when the schools list itself was never loaded.
  A source that fails never fails the plan: the plan comes without it, with a note and its key in `missing`:
  `osm`, `city:<layer number>`. (`lamps` in `missing` is not a failure: the city's lamp layer loaded and has no posts there.)
- `GET /api/schools/{id}/street` gives what stands in the streets, for the 3D walk: `things` (lamps, stops, hydrants, bike docks,
  benches...), `trees` by kind, `crowns` with their real size, `shops` (the kind of business only, never a name), house
  `numbers`, `heights` of the buildings, `bikeways`, `barriers`, and `missing`. Nothing about people is asked for or kept.

What the page should know about a plan:

- `suggestions[].places` holds every place that fits the item, the ones to show first at the head; `more` is how many
  there are past the first three. `fit` says, by kind of place, why a place of that kind fits the item (the matching rule
  only). `why` is the short reason for the item as a whole.
- A place has `label` (something short for a button: a garden's own name, else the street, else the title), and by kind:
  `line` (quiet: the stretch itself), `ring` (site: the plot), `known` (gate: true when it is the gate of the hand-made map).
- `fast` and `shade` can be `null`: not known, because the streets' speed limits or the tree canopies did not load.

All `[x, y]` are map units, the same as the hand-made school maps: `x = 7.4 × (east − (E0 − 330))`,
`y = 7.4 × 0.74 × ((N0 + 330) − north)`, where (E0, N0) is the city's point for the school in the Israel TM grid (EPSG:2039).
The frame is 4884 × 3614.2 units (660 × 660 m) and the school point is its centre, [2442, 1807.1].

### A static copy

    cd server && uv run python -m app.snapshot 31468 30528 --out ../public/plans

writes `<id>.json` for each school (the same body as the plan endpoint) and `index.json` (the same as `/api/schools`), so a
static copy of the site can show those schools without the server.

`npm run plans` (from the project's root) does this for every school: `python -m app.snapshot --all --out ../public/plans`.
For more than ten schools OpenStreetMap is asked once, for the whole area, and the answer is cut for each school: asking school by
school makes its public server refuse after a few dozen.
It takes one school at a time and waits 5 seconds after each school it had to pull from the sources, so all 215 take about
25 minutes and about 45 MB. It can be stopped and run again: a whole plan saved in the last 30 days is skipped. A plan that
came out with a source missing never replaces a whole one; such schools are listed at the end, and the exit code is 1.

## Hosting

Settings from the environment, all optional:

- `PLANS_DIR`: a folder of saved plans. A saved plan younger than `PLANS_MAX_AGE_DAYS` (default 90) is served as it is;
  otherwise the plan is made live.
- `ALLOWED_ORIGINS`: more origins that may call the API, separated by commas, on top of the built-in ones.
- `PORT`: given by the host; the start command passes it to uvicorn.

- `SITE_DIR`: the built site. When set, this server serves the pages too, at the same address.
- `OSM_DIR`: OpenStreetMap's part for every school, stored beforehand (`data/osm`). When set, Overpass is not asked for it.

### Render

`render.yaml` and `Dockerfile` at the project's root make one web service: the site and this server at one address (Frankfurt,
free plan, health check `/api/health`). To connect it: a Render account, New, Blueprint, choose the repository, Apply. After that
every push to `main` updates it. On the free plan it falls asleep when nobody visits, and the first visit after that waits
about a minute. Its disk starts empty each time, so the plans (`public/plans`) and the streets (`data/osm`) travel with the code.

To try the same thing on a computer: `docker build -t haeir-ona . && docker run --rm -p 8080:8080 haeir-ona`.

To renew the streets, once in a few months: `cd server && uv run python -m app.stock --out data/osm`. Overpass is a public server
and refuses often; what did come is kept for a week, so run it again until it says how many schools were written.

## Data sources

1. The city's GIS (`gisn.tel-aviv.gov.il`, service IView2), in grid metres. Layers: schools 461, buildings 513, blocks 626,
   streets with speed limits 387, construction sites 499, businesses 925, trees 628 (drawn on the map), tree canopies 574
   (for shade: only canopies of 200 m² and more are asked for, with thinned outlines, because the whole layer is 8 MB a
   frame), green areas 551, playgrounds 696, kindergartens 460, lamp posts 997 (this one covers only parts of the city).
2. OpenStreetMap through Overpass: crossings, traffic signals, benches, bollards, street lamps, fences and walls. The main
   server is asked first; if it has not answered after 4 seconds the mirror is asked too, and each gets 25 seconds. If both
   fail the plan comes without these, and says so. An answer that carries a `remark` (Overpass's way of saying the query
   ran out of time) counts as a failure and is never kept. OpenStreetMap is drawn by volunteers: things may be missing.

Replies are kept on disk in `server/.cache/` for 7 days (the schools list for 1 day). When a source is down and an old copy
exists, the old copy is served. Delete the folder to pull everything again.

Manners towards the sources (`app/hub.py`): callers who ask for the same thing at the same time share one fetch; at most 8
requests to the city and 2 to Overpass run at once; a source that just failed is not asked again for 90 seconds.
There is no rate limiter for the API's own callers.

A failure is never shown as "nothing there". Every kind of place is worked out only when all the layers it is read from
loaded (a failed business layer must not turn every street into a quiet stretch), and an item says "not found" only when
every source of its need loaded; otherwise it says which data did not load.

## Privacy rule

Several city layers also hold people's details: principals' and teachers' names and phones, business holders' names and id
numbers, permit holders. They are never requested, stored, logged or returned.

- `app/gis.py` has one list of allowed fields per layer (`FIELDS`), and one function that builds every query from it.
  `outFields=*` is impossible; a field outside the list raises an error before anything is sent.
- Whatever the city sends back, only the allowed fields are kept before the reply is cached.
- `tests/test_privacy.py` fails if any query of a full plan asks for another field, or if a private word or value shows up
  anywhere in a plan, the schools list or the cache.
- Requests to both sources carry a generic `User-Agent` and nothing that names a person or the project.

## How places are found

Places are kept within 300 m of the school, in a straight line. `metres` is that distance.

| kind | from | rule |
|---|---|---|
| `gate` | city | The school's point in the city's list (it falls inside the building; the real gate is unknown, and a note says so). For the six schools with a hand-made map, the gate marked on that map. |
| `crossing` | OSM | Crossings within 14 m of each other are one junction, one place. `fast`: the nearest street line within 15 m allows 50 km/h or more, and no traffic signal is at the crossing or within 20 m. |
| `site` | city | Construction sites whose stage is תחילת עבודות, עבודות עפר וביסוס, גמר יסודות or גמר שלד. Not counted: פתיחת תיק and פיצול תיק (nothing is built yet), גמר בניה, and sites with no stage (these hold completion and occupancy certificates). One place an address. |
| `shop` | city | One place an address whose use is חנות מכולת, קיוסקים, סופר מרקט, מסחר בפירות וירקות or מסחר במזון. |
| `garden` | city | Green areas of 200 m² and more (patches of one name within 50 m are one garden; not types 5 and 14 of `sug_gan`, which by the data are boulevards, strips and small verges: the city gives no legend, this is our reading), and public playgrounds (types גינה, גן, מגרש משחקים, מגרש משחקים בחורשה, חורשה; not school yards, dog corners or traffic islands). A playground inside a garden is part of it. |
| `kinder` | city | Kindergartens; those within 15 m of each other share a place. Institution names only. |
| `bench` | OSM | Each bench. |
| `bollards` | OSM | Three or more bollards chained by steps of 6 m or less: one place at the middle one. |
| `lamp` | city, else OSM | One place a street: the middle post of each named street with three or more posts. |
| `fence` | OSM | Fences and walls 20 m long or more, at their middle. |
| `quiet` | computed | Every street line is sampled every 2 m; a run of 48 m or more with no business or institution within 25 m is a quiet stretch. Every school and kindergarten counts as an institution. Storage, parking, transformer rooms and closed units do not count as businesses. Two carriageways of one street (within 20 m) count once, and a named street gives one place: its longest stretch. |

Every place also says `shade` and `street` (the named street within 30 m). Shade is the site's own rule
(`treesNear` in `src/web/places.ts`): the centre of a tree canopy of 200 m² and more within 220 map units, about 30 m.

## How the proposal rule works

The catalog is in `app/catalog.py`: items 1–12 and the board's items 104–111 come from `app/catalog.json`, which
`tools/dump_catalog.ts` writes from the site's own code (`npx tsx server/tools/dump_catalog.ts > server/app/catalog.json`,
from the project's root), and the four new items (207, 208, 209, 214) are copied from the designers' sheets.

Each item needs one kind of place, and is suggested wherever that kind was found within 300 m. Nothing is scored.

- crossing → crossings; site → construction sites; shop → shops; garden → gardens; gather → gardens or kindergartens;
  gate → the gate; lamp, bollards, bench, fence → the same.
- Items 5 and 9 (the resident's window and niche) go to quiet stretches. This rule is the designers' own, not the source
  material's, and the `why` text says so.
- Item 11 needs a gathering place that also has shade.
- Item 214 (flowers on fences) goes to fences; when OpenStreetMap has none, it is still suggested at the gate, where its
  counter stands.
- Items 4 and 10 need a turn of a walking route and a drop-off place: there is no such data, so they are `unplaced`. Item 2
  needs only a sidewalk, which is no reason to pick a place, so it is `unplaced` too ("צריך מסלול הליכה").
- An item whose kind of place was not found is `unplaced`, with the reason: not found within 300 m, or its source failed.

The order of an item's places (`pick` in `app/proposals.py`, one small function): fast crossings first, then the nearest;
one place a kind a street before a second place of the same street. The page shows the first 3; `more` counts the rest. Suggestions are ordered: the gate's items first, then by the distance of
each one's nearest place.

## The thinking: `POST /api/schools/{id}/think`

A rule-based engine (`app/walk.py`, `app/think.py`), not an AI model: the same question always gets the same answer.

1. **Homes.** The buildings of the addresses the city assigns to the school (layer 987, codes only, never the address), within 600 m.
   With fewer than 15 of them, every ordinary building there. `assigned` in the answer says which.
2. **Walks.** The shortest way from every home to the gate along OpenStreetMap's streets. Worked out, not counted.
3. **Choice.** One installation at a time, the one that adds most to the walks that pass it. A layer a walk already meets is worth
   less the second time; safety is worth double at an unsignalled crossing of a 50 km/h street.
4. **Reasons.** Each choice says why, from the same facts. A crossing within 15 m of a marked loading bay (layer 450) says so.

The question carries what the person set: the count, the layers that matter, the gate, their home, what to keep and what to skip.
Nothing of it is stored; a home stays in the body of one request and never enters a link.

`seen.photo` is the city's aerial photo around the place. `seen.street` only links to Google Street View: Google's terms forbid
taking data from its pictures or showing them beside another map.

## Parked cars: `GET /api/schools/{id}/parking`

Read from `data/parking/<id>.json`, which `scripts/parking/find_cars.py` writes on one computer (it needs the car model and its
software, about 740 MB, in `~/.cache/haeir-ona-parking`; the server itself needs neither). The method and its limits are at the
top of that file. `photo: null` means the school was not looked at. A crossing with parked cars within 15 m gets a reason and more
weight for safety. The city's open-data terms do not mention the aerial photos: ask before publishing what was found in them.
