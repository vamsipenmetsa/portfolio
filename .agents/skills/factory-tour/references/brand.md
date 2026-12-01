# Build the client's brand book

Use this only for a **client-specific tour**. The default AI/RUN look needs none of it. The brand book lives in `brands/<slug>/` at the repository root. That folder is git-ignored, and the book is reused by every team whose `team.account` it lists. In the commands below, `S` and `RUN` are set as in [the skill](../SKILL.md) and `PACK=brands/<slug>`.

**Collect only what the deck uses.** Every field below has a consumer in the tour. The copy stays verbatim M2. The brand never adds claims, product names or numbers, and props carry only the client's name or logo. The deck's meanings stay fixed: blue is AI, warm is people, steel is systems, orange is focus and the work item, and green, amber and red are status.

## B1 · Identify the client

Start from `team.account`. Confirm the public brand name, the official domain and the industry, and ask the user when the account is a code (ADNOC's is `ADNO-TLNT`) or names several companies. Find the existing pack whose `client.accounts` lists the account:
- **Approved:** reuse it silently. Run only `brand.py check "$PACK" --team "$RUN/team.json"`.
- **Draft:** finish it from B4.
- **The user says "refresh the brand", or no pack exists:** do B2–B6. Start a new pack with `python3 "$S/brand.py" init "$PACK" --name "<Brand>" --account "<team.account>" --domain <domain>`.

## B2 · Research (web search and fetch)

Search with the client's **public brand name only**. Never put team data in a query: team name, codes, people, contacts, numbers or project words. `sources.json` records every query, and the check rejects any query that carries team data. Run this query set and add more of the same kind if needed:

`<brand> brand guidelines` · `<brand> brand book pdf` · `<brand> press kit` · `<brand> media assets logo` · `<brand> logo svg wikimedia commons` · `<brand> brand colors hex` · `<brand> typeface` · `<brand> official website` · `<brand> products` · `<brand> annual report`

Choose sources in this order, and record each one in `sources.json` as `{id, url | file, kind, title, why, accessed}`:

1. A brand book, logo or image the user supplies (`kind: user`, `brandbook`).
2. The official brand or press portal (`press`).
3. The official site (`site`). It is probed in a real browser.
4. Official reports, PDF (`report`). Annual reports hold the client's own imagery and colours.
5. Wikimedia Commons for the logo SVG (`logo`). Use the `upload.wikimedia.org/...` file URL when `Special:FilePath` returns 404, and the English Wikipedia upload path (`/wikipedia/en/…`) for logos kept there, such as ADNOC's. Simple Icons is an alternative.
6. Wikipedia (`wiki`).
7. Aggregators (`aggregator`): Brandfetch, brand-colour sites. They corroborate only and are never `official` on their own.

If the main site blocks scripts (adidas.com and adnoc.ae both returned 403), use group companies that carry the same identity, their stylesheets and their annual reports. Colour-list sites disagree with each other: prefer the brand's own CSS variables.

## B3 · Collect

```sh
python3 "$S/brand_collect.py" "$PACK" --fonts "<Google Fonts spec of each open stand-in>"
```

The collector fetches every source and records any failure: a 403, a bot check (an empty answer) or an HTTP/2 reset that a retry over HTTP/1.1 does not cure. When one fails, add another source and run it again. It writes `evidence.json`:
- swatches and named variables, kept apart from pixel counts, with near-identical colours merged and framework variables skipped;
- computed styles of the page's header, headings, links and buttons;
- loaded fonts and `@font-face` names;
- logos as one evenodd path, in `marks/<id>.svg` (mono) and `<id>-color.svg`;
- image candidates in `assets/candidates/` (≤ 1600 px, ≤ 350 KB), including `og:image`;
- PDF text, fonts and swatches.

Proprietary font files are never downloaded: only the open stand-ins named with `--fonts` go to `assets/fonts/`. Use `--offline` to re-extract without fetching.

## B4 · Compose brand.json

Write `brand.json` from the evidence. Copy [the Northwind example](../examples/northwind-brand/brand.json), a fictional but complete pack, as the template.

| Section | Required | What it holds | Used for |
| --- | --- | --- | --- |
| `client` | yes | `name` (exact casing), `slug`, `accounts`, `domain`, `industry`, `makes` (one line), `status` draft/approved, `researched`, `approved` | Lockup, the mark on every sign that names the client, cache, approval gate |
| `logo` | yes | `primary` SVG (the colour logo), optional `mono`, `symbol` (compact, readable at ≤ 24 px; required when the logo is very wide or tall), `wordmark`, `clearSpace`, `minPx`, `colors` | Header and hero lockup (EPAM \| AI/RUN × client; a logo taller than wide shows its symbol with the `wordmark` set beside it), card corner, 3D signs, trucks, flags, boards, package |
| `color` | yes | `primary`, `secondary[]`, `accents[]` as `{hex, name}`, `neutrals` {ink, paper, panel, line}, optional `dark` {paper, panel, ink, line} and `hero` {bg}, `proportion` | CSS tokens in light and dark, the 3D remap, sign colours, the package |
| `type` | yes | `display` and `text`: `family` (official), `license` open/proprietary, `use` (the face the deck uses), `google` (CSS2 spec), `files` (from `--fonts`), `weight`, `stretch`, `case`, `tracking`, `why`; `labels` {case, tracking} | Fonts in the page and on 3D signs |
| `shape` | default | `radius` 0–16, `rules` hairline/none, `surfaces`, `density` | Cards, tiles, chips, pins, toolbar |
| `motif` | optional | `kind` stripes/diagonal/dots/grid/waves/chevron/arcs, `count`, `angle`, `colors`, `name` | Hero rule, boards, flags; stripes also drive the progress and wipe variants |
| `style` | default | `personality` (3–5 words), `ui` {progress `default`/`lines-3`, wipe `none`/`stripes`, tiles `default`/`scoreboard`, labels `upper`/`none`, corner true/false} | UI variants only, never the copy |
| `imagery` | recommended | `style`, `treatment` full/mono/duotone, `hero[]` and `gallery[]` as {file, focus, alt, credit, flags} | Hero cards |
| `objects` | yes, ≥ 1 | 3–6 signature objects: {id, name, why, shape, colors, scale, `slots` (item, landmark, yard, cargo), `builder` (`lib:<id>` or `objects.js:<id>`)}; at most one `item` | The work item's package, a landmark in the south yard, yard objects in free yard space, cargo at the dock, the gallery |
| `world` | optional | `preset` sport/energy/logistics/retail/finance/health/automotive/telecom/agri/tech/generic; without one the client's industry picks it | Domain props in free yard space inside the fence (tall ones behind the line) |
| `gaps` | yes | `[{what, fallback}]`, empty when nothing is missing | Brand board |

Rules for every value:
- **Provenance.** Every value node carries `from` (source ids) and `basis`:
  - `official`: published by the client.
  - `observed`: measured on the client's own channels.
  - `derived`: computed, such as dark surfaces, a mono logo or a symbol cut from the logo.
  - `inferred`: the agent's judgement, with a one-line `why`. Objects and world are usually inferred.
- **Hex values.** Copy every hex exactly as published. The theme derives readable tints and never changes an `official` value.
- **Fonts.** For a proprietary face, record its name, choose a free Google Fonts stand-in in `use`, and say `why`. Archivo, with its width axis, stands in for many wide grotesks.
- **Objects.** Pick what the client makes or is known for: sneaker, football or shoebox for sport; tank, drum or flare stack for energy; card or vault for a bank. Reuse `lib:` builders (crate, pitch, track, floodlight, stadium, gasSphere, flareStack, pipeRack, flag, board); the `world` preset adds them for you (sport: stadium and track; energy: gas spheres, a flare stack and a pipe rack). Write new ones in `objects.js` by following [brand objects](brand-objects.md). The `item` object is the client's package. It carries the work item, whose per-step layers stack exactly as in the default look.
- **Images.** Use official channels first, cropped to the subject, without identifiable people or buildings under copyright. Every image needs a `credit`. Mark AI-generated, stock or unofficial images in `flags`.

## B5 · Check and show the brand board

```sh
python3 "$S/brand.py" check "$PACK" --team "$RUN/team.json"
python3 "$S/build.py" "$RUN/team.json" "$RUN/brand-preview.html" --brand "$PACK"
python3 "$S/brand.py" board "$PACK" --preview "$RUN/brand-preview.html" --team "$RUN/team.json" --pdf
```

The check fails on any of these:
- a missing section or file, or a value without `from` and `basis`;
- an official or observed hex that is not in the evidence;
- an aggregator cited as the only official source;
- a query that carries team data;
- an unsafe SVG or a proprietary font file;
- an image over 350 KB or 1600 px, or without a credit;
- an object without its builder, or `objects.js` touching text, canvas, the DOM or the network;
- contrast below WCAG AA in light or dark.

It warns when a brand colour is within ΔE 25 of a deck meaning. That colour is kept to the logo, hero and livery.

`brandbook.html` and `brandbook.pdf` form the shareable brand book:
- cover;
- marks;
- colour, with the derived deck colours and the fixed-meanings table;
- type;
- shape, motif and style;
- imagery;
- objects and world, with the runtime placement and the object gallery;
- the tour in light, dark and phone;
- sources, queries, gaps and the check.

## B6 · Approve

For a new or refreshed pack, show the user the brand board and wait for an OK or corrections. Apply the corrections, rebuild the preview, regenerate the board and show it again. On OK, run `python3 "$S/brand.py" approve "$PACK"`, then rebuild the candidate. A session that cannot wait builds with the draft and says so in the hand-off. `release.py` refuses a tour whose embedded brand is still a draft.

## How the theme reaches the tour

`build.py --brand` checks the pack and computes the theme with `brand_theme.py`. It puts the CSS in `<style id="tour-brand-css">` and the theme in `<script id="tour-brand">`. The template's own code is unchanged, so the renderer hash, and every `slides.json` catalogue, stays the same with or without a brand.

| Deck surface | Branded |
| --- | --- |
| Page tokens | Ink, paper, panels, rules, action and accent text in light and dark; radius, rules, label case; display and text faces |
| Lockup and hero | EPAM \| AI/RUN × the client's logo; the hero in the brand's dark with the photo (or the logo watermark) and the motif |
| 3D materials | `SKIN.remap` in `mat()`: neutrals move to the brand's neutral temperature at the same lightness, decor colours (including orange used as paint on flags and dock accents) move to brand colours. Actors, AI blue, status, skin, glass, nature and wood stay. Glows, LEDs and the focus orange of the work item, its rings and pins never pass through `mat()` and stay. |
| Signs, tags, plates, boards | `SKIN.canvas` colours. Every sign that names the client shows its mark. |
| Work item | Rides in the client's package (the `item` object, else a branded crate) with an orange focus band. The per-step layers are unchanged. |
| Cards | Every card, branded or not, that runs long is zoomed to 94 %, 88 %, then 82 %; only then it scrolls, with a "Scroll for more" hint. |
| Objects | Landmark in the south yard, yard objects and world props in free yard space, low boards along the front road, cargo and flags at the dock, truck decals; never in the camera corridor |
