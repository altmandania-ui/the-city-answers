# The sidewalks and the crossings of the maps

`public/ways/<school id>.json`, read by `src/ways/data.ts`, one for each of the 215 schools of Tel Aviv. Aya asked for them on 27.12.2026:
the width of the sidewalks by classes, and every crossing, with a traffic light and without one, on all the maps of the site.

No open layer has them. The city's GIS has no sidewalks, OpenStreetMap has no widths here, and many painted crossings are missing from it.
So they are measured.

**Width.** The sidewalk runs from the edge of the plots (GIS layer 837, everything that is not "תחבורה") to the kerb. The kerb is found in the
city's aerial photo of 2026 (`WM/IView2Ortho2026WM`, zoom 20, 12.7 cm a pixel): along each stretch of plot edge the photo is straightened, and
the line where the sidewalk's paving turns into road or parking is followed (`meas.py`). A stretch that trees, shadow or works hide is
saved as 0, "לא נמדד". Checked against 39 stretches around ארנון read by eye: 35 are within 0.45 m. Building sites are the weak place: a fence
reads as a narrow sidewalk. Trees and a cycle path on the sidewalk are inside the width: it is not the free width.

**Crossings.** OpenStreetMap's, and the zebras painted on the road in the same photo (`zeb.py`). A faint or small one counts only
if the same bars are in the photo of 2025 as well and the place is not as dark as a parked car (`conf.py`). Of 56 such
crossings picked at random over the city and looked at, one was not a crossing. Around ארנון each one was checked by eye (`by_eye` in `asm.py`).
A crossing has a light if OpenStreetMap says so or has a signal there, or if it is at a junction with lights in the city's list (layer 547).
"Without a light" means that none of these says there is one.

**From where to where.** `ends.py` looks again at the bars of each crossing: in which direction they lie, and how far they go; the line is carried on to
the kerbs that were measured. Where a tree or cars hide the bars it is straight over the street, from kerb to kerb. Around ארנון these too were
checked by eye (`by_eye`). `vends.py` draws them over the photo.

**The lamp posts** (`public/lamps`, `src/ways/Lamps.tsx`) are not measured: they are the city's own list, layer 543 of the GIS, fetched by `lamps.py pos.pkl`.

**Outside Tel Aviv** there is no such photo or layer: both kinds of crossing come from OpenStreetMap (`src/city/around.ts`), laid straight over the
street and as long as the street is drawn, and no widths.

## To run it again

Needs `pyproj shapely numpy pillow opencv-python-headless httpx scipy`, a working folder (`/tmp/w` in the scripts; about 1 GB of tiles) and first the downloads:
`cityland.py` (the plots, the street lines and the junctions of the GIS) and `osmx.py` (the crossings and signals of OpenStreetMap).

`fit_route.py`, `fit_gate.py` → `prep.py` (street edges and list of tiles) → `dl.py` (tiles) → `run.py` (measures; `run.py arn` only around ארנון) → `conf.py cityRun.pkl` →
`asm.py cityConf.pkl` → `ends.py` → `exp.py asm.pkl` (writes `public/ways`). `view.py` draws a result over the photo, to look at.

The two `fit_` scripts fit Aya's two drawings of ארנון to the city's plots; their results are the two `Fit`s in `src/ways/data.ts`.

## streets.py

Puts the widths measured around all the schools under street names and house numbers: `public/ways/streets.json`, read by `src/instreet/widths.ts` ("בדיקה ברחוב" in the catalog). Run it again after the measurements change.
