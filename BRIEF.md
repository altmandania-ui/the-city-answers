# העיר עונה לילד — Illustrated board: design brief

This brief upgrades the site described in the project document ("Build brief for Claude Code" section). The data layer stays the same. The look and the main view change: the route to school becomes an illustrated board game, in the spirit of the reference image.

The project does not exist yet. Start a new Vite + React + TypeScript app in this folder. First build the data layer as the project document's build brief describes (`content/data.json` built from `content/project.md`), then build this board as the main view.

## Files in this folder

- `content/project.md`: the full project document, exported from Claude Docs. It is the only source of content. Never invent content, numbers or source tags.
- `design/reference-board.png`: the style reference (an illustrated board-game map of a café's history, by another illustrator). Use it to learn principles only. Do not trace it, copy its compositions or characters, or reuse its text.
- `public/assets/map-frame6.png`: Aya's real map of the area. It is not in the folder yet; Dania will add it later. The board does not need it. If the site has a "real map" view, show a placeholder there until the file exists.

## The idea in one line

The walk to school is already a board game: a path, squares, and things that happen on the way. In a normal board game, the board punishes the player ("go back 2", "skip a turn"). Our project says the city should adapt to the child, not the child to the city. So the site shows two boards:

- **"היום" (today):** the board as it is now. Its squares are penalties for the child: the sidewalk is closed, so go back; the green is too short, so wait for a parent.
- **"העיר עונה" (responsive):** the same path, the same squares. The penalties are gone, and on those squares the street does something instead.

One toggle switches between them. The path, square positions and vignettes stay in place, and only what happens on each square changes. This toggle is the project's thesis made visible, so it must be the first thing a lecturer sees and clicks.

## What the reference teaches (apply these, do not copy the image)

- One thick, winding path that fills the page in S-curves, divided into numbered squares with short hand-lettered text inside.
- Big moments sit outside the path as illustrated vignettes: a building front, a person, an object. Each one is tied to its square by a thin dashed line or a map pin.
- Time markers in bold, large numerals next to key squares (the reference uses dates; we use clock times).
- Flat colour, thin black linework, a small palette, visible paper grain, slightly imperfect edges, and colour that sometimes misses the line, like a risograph print.
- Small details reward a second look: a speech bubble, a sticker, a pin.

## Board layout

- Orientation: RTL. The path starts at the bottom right ("הדלת") and ends at the top left ("השער").
- The path holds about 20 squares, plus 5 large station squares that match the 5 stations in `data.json`.
- Each station has one large vignette beside the path. Smaller vignettes sit next to individual squares.
- Clock times beside the key squares: 07:40 at the door, then times rising toward the gate. Space them in proportion to walking at 20–30 m/min over a route of about 300 m. Mark the times as illustrative in `data.json` (`"timeIsIllustrative": true`).
- A child token (a small, simple figure of a child with a backpack) stands on the current square.
- Desktop: the board fits a 16:9 screen. Mobile at 390 px: the path turns into a vertical zigzag that scrolls, and the vignettes alternate sides.

## Squares (put these in `data.json`)

Each square has: `id`, `stationId`, `direction` ("A", "B" or "base"), `today` (text), `responsive` (text), `layerIds`, `sources`, and `vignette` (an id or null). Copy the source tags exactly. Texts are in Hebrew; keep them this short.

| # | Station | Dir | today | responsive | Layers | Sources |
|---|---|---|---|---|---|---|
| 1 | הדלת | A | אין סימן לאן ללכת. ההורה מוביל. | יוצאים ומוצאים קו על המדרכה. כל לוח מנגן תו. | התמצאות, משחק | [ע״י 136], [ת״א 34–35], [12] |
| 2 | הדלת | base | ההורה מחזיק ביד. | שבוע ראשון: ההורה הולך ליד. אחר כך מאחור. | — | [ע״י 39] |
| 3 | הדלת | A | כל הפינות נראות אותו דבר. חכו להורה. | בפנייה מחכה דמות בגובה 1.1 מ׳, עם שם שלא משתנה. | התמצאות | [2], [3], [ע״י 134] |
| 4 | אתר התמ״א | base | המדרכה סגורה. רדו לכביש לצד הגדר. | מעבר מוגן לאורך הגדר, ברוחב מלא. | בטיחות | [ת״א 120–121] |
| 5 | אתר התמ״א | A | גדר אטומה. אין מה לראות. | חלון הצצה בגובה מטר. רואים את המנוף. | מקומות של הסבר | [ת״א 120–121], [21], [איה] |
| 6 | אתר התמ״א | base | משאית יוצאת מהאתר. עצרו וחכו. | הכלים הכבדים לא זזים בשעות ההגעה. | בטיחות, זמן ושינוי | [ת״א 120–121] |
| 7 | אתר התמ״א | B | חנות סגורה, דלת אטומה. | חנות שהיא תחנה מוכרת. אפשר לפנות אליה. | קהילה | [19], [תקדים: קודומו 110] |
| 8 | גדר האבן | B | קיר שאין מה לעשות איתו. | מעבירים יד, והאבנים מנגנות. שניים משלימים מנגינה. | צליל, משחק | [ע״י 46], [ת״א 72–73 סעיף 3.4], [20] |
| 9 | גדר האבן | B | — | מכניסים גולה עם ציור לפתח בגדר. מחר מחכה תשובה. | קהילה, קול ומשוב | [16], [ת״א 14–15] |
| 10 | המעבר | A | הירוק קצר מדי. ההורה ממהר. | קופצים בקלאס. המשבצת האחרונה היא לוח לחץ, והירוק מתארך. | בטיחות, משחק | [5], [ת״א 32–33], [ת״א 72–73 סעיף 3.6] |
| 11 | המעבר | A | — | בזמן הירוק מתנגן שיר השכונה. | צליל | [20], [ע״י 128] |
| 12 | השער | base | רכבים עוצרים ממש בשער. חזרו משבצת. | רחוב השער סגור לרכב בחלון הבוקר. | בטיחות, זמן ושינוי | [ע״י 130], [תקדים: School Streets] |
| 13 | השער | B | — | מדביקים מדבקה על מפת המסלול: אדומה למה שמפחיד, צהובה למה שאהב. | קול ומשוב | [עדכון], [1] |

Layer names must match the eight layers in `data.json` exactly; "—" means no layer.

Fill the rest of the 20 squares with plain walking squares (number only, no text), so the board breathes. Where `today` is "—", the square is empty in the today board: that thing does not exist today.

The penalty wording in the today texts ("חזרו משבצת", "חכו להורה") is presentation framing, not a claim. Give those squares the source tag `[הצעה שלנו]` in addition to their factual sources.

## Vignettes (one SVG file each)

Every vignette is a separate file in `public/illustrations/<id>.svg`, loaded by id. Dania may replace any of them with an illustration she draws, buys or curates, so keep them independent: same file name, same viewBox, nothing inlined into components.

Prefer objects and places over people. Code draws objects well and people badly.

- `door`: a building entrance on a narrow inner street, with the line starting at the doorstep.
- `character-corner`: a 1.1 m street character standing at a corner. Abstract and friendly: a post with a face and a name plate, not a cartoon animal or any known character.
- `tama-fence`: a construction fence with a round peeking window at child height, a crane behind it, and a protected walkway beside it.
- `shop-station`: a small shop front with a sticker on the door.
- `stone-fence`: a low stone garden fence, with a few stones lifted like piano keys.
- `marble-mail`: a slot in the fence, a marble rolling down a little chute into a resident's box.
- `hopscotch-crossing`: hopscotch squares that end at the curb, a traffic light and a zebra crossing. The last square is a different colour.
- `school-gate`: the school gate with the street closed by planters, and a board with red and yellow stickers.
- `child-token`: a simple child figure with a backpack, about 40 px tall on the board.

Each vignette shows its responsive state on the responsive board and its today state on the today board (for example, the fence with no window, the gate with cars). Two files per vignette (`<id>.today.svg`, `<id>.responsive.svg`) are fine.

## Time modes

Three tabs: "בוקר של יום חול", "לילה", "שבת וחג". The rule from the document holds: outside a weekday morning, the board lowers stimulus and adds nothing.

- **Weekday morning:** the full responsive board, as above.
- **Night:** dark paper (deep blue-grey, not black). The path is unlit except for the 2–3 squares around the token, which glow softly as it moves. The hopscotch is off and the line is lit but silent. One lit window at the shop-station, and one quiet sound mark at the TAMA corner. Sources: [פגישה], [ת״א 14–15], [19].
- **Shabbat and holidays:** chalk drawings on the path, the inner street closed by residents with a bench and a toy box (chalk, ropes). No device icons anywhere. Sources: [ת״א 72–73 סעיף 3.7, 2.6], [תקדים: Playing Out].

Switching modes repaints the same board. Nothing moves position.

## Layers

Eight chips in a row along the edge, from `data.json`. Turning a layer on highlights its squares (a thicker outline in the layer colour) and dims the rest. Turning it off restores the board. A layer card opens beside the board with what the city does, our ideas, the basis with source tags, who is responsible, and ethics.

## Walking through it

- A "צעד הבא" button and the arrow keys move the token one square. Do not use a dice: the walk is not random.
- On each move, a card shows the square's text for the current board, why it works, and its source tags.
- Clicking any square jumps the token there.
- A direction filter (א׳ / ב׳ / שניהם) fades the squares of the other direction. Alternative C is a third option: the board with only the `base` squares in their responsive state, and everything else empty. It looks safe and bare, which is the point.

## A second, small view: how we got here

A short path in the same style, with dates instead of times, for the crit. Its milestones come from `project.md`: the update document (28.11), the shift from Lynch to Gibson after Yoram's feedback, the two policy documents, the Urban95 meeting (2.12), and the night and Shabbat modes. Keep it to 6–8 stamps.

## Illustration technique: make it look hand-made

- Lines: draw every outline with slight wobble. Use rough.js (low roughness, about 0.6–1) or perfect-freehand for strokes. Line weight varies a little. No perfect circles or perfectly straight long lines.
- Colour: flat fills offset 1–3 px from the outline, like a misregistered print.
- Texture: an SVG `feTurbulence` grain filter over the whole board, blended with multiply at low opacity. Add a subtle paper texture to the background.
- Palette tokens in one file (`src/theme.ts`): paper #f7f4ec, ink #3b3835, path colour (start from a deepened peach such as #e58f78 and expose it as a token), yellow #f2c94c, blue #72b8d2, green #a9cfb4, plus a night set. Dania will tune colours, so nothing is hard-coded in components.
- Fonts: CSS variables `--font-display`, `--font-hand` (square texts and times) and `--font-text`. Dania will put her font files in `public/fonts`. Until then, use system fallbacks.
- Avoid: gradients, drop shadows, glassmorphism, emoji, icon libraries, stock images, AI-generated images, and anything that looks like a dashboard. Small details (a sticker, a pin, a speech bubble) are welcome where the content supports them.

## Tech

Keep the stack from the project document: Vite + React + TypeScript, a static build, `dir="rtl"`. Render the board as one SVG with the path drawn as a single `<path>`, and place the squares along it with `getPointAtLength`, so the board can be reshaped by editing one path. Keep the `?edit=1` mode from the original brief, and extend it so the path control points can be dragged too. Accessibility: every square is a focusable button with a Hebrew label, focus is visible, targets are at least 44 px, and `prefers-reduced-motion` stops the glow and the token animation.

## Working order

1. Board skeleton: the path, numbered squares, token, today/responsive toggle and step-through, with grey placeholder boxes for the vignettes. Screenshot it with Playwright at 1440×900 and at 390 px, and stop for review.
2. The hand-made treatment: grain, wobble, offset fills and palette, applied to the skeleton. Screenshot again.
3. Vignettes, one at a time, each in both states. Screenshot after each.
4. Time modes, then layers, then the "how we got here" view.

## Done when

- The today/responsive toggle changes every square and every vignette, and nothing moves position.
- Every square text and source tag comes from `data.json`, and matches `project.md` exactly.
- The token steps through all squares with the button and the arrow keys, and the card shows the sources.
- Night and Shabbat repaint the same board, and Shabbat shows no device icons.
- Each vignette is a standalone SVG file that can be swapped without touching code.
- No horizontal scroll at 390 px, and Lighthouse accessibility is 90 or higher.
