# Style the tour

Start with the [builder's tour template](../assets/factory-tour.html) and its sources in `assets/src/`. It includes the Mission lockup, typography, colour tokens and responsive layout. Use the [design book](AIRUN-Mission-2026-web-design-system.html) when choosing a component or adjusting a visual. Keep the 3D style: low-poly forms, light facades, dark fascias, LED edges and the existing palette.

- **Frame the scene.** The opening and closing use dark hero cards; the plant keeps the presenter's theme (light or dark) on every slide. The opening rises from the main gate while a light runs down the belt from step 1 to the dock. In between, keep a single card at the top left with the subject in the free area beside it. Shots are framed into that area; a building that would hide the subject fades almost away (to 8 %), and the rest of the plant goes quiet while the subject keeps its colours. The top progress strip, the pins and the bottom toolbar orient the audience. The header names the team and the chapter, and it steps aside on the hero cards.
- **Buildings answer the pointer.** A hover names a building that has a slide; a click opens it, and a click on a station opens the step of the workplace under the pointer.
- **Every station is told twice.** Its outside slide says what it takes in, who works there and what it hands on (and lists a cell's steps); each step then has its inside slide. The factory chapter also has *The shift* (before → the goal), and What's next has *Open issues and what we need* when the team lists issues.
- **The audience sees no controls of the presenter.** The short or full tour (**M**), Before AI (**C**), inside or facade of a station (**V**) and the delivery replay (**R**) are switched from the keys or the presenter view. While Before AI is on, the room sees one badge with the old number.
- **Keep the card a slide, not a page.** The eyebrow names the tour's chapter (The factory, The line, Results, Controls & cost, What's next, Appendix), never an M2 section number; a step adds its actor, its number and its station. A title that says what happens, at most a sentence or two (aim for 45 words or fewer; a long first sentence is cut at a clause and marked "…"), then one visual: the schema of the line, up to three before → after numbers, tags, or a quote. The card never scrolls at 1366×768, and the check fails one that does. Longer source text goes to the presenter view, where it is listed with its M2 path.
- **Use the component that carries the evidence.**
  - The **schema of the line** has lanes for Person, Agent and System, one node per step and every station's name under the lanes (in two staggered rows when they crowd; on very long lines only the current station). It draws the way travelled, rings the current step and groups a cell's steps.
  - A **step card** reads left to right: what enters, who works (actor colour), what it produces (orange frame, like the work item), then the schema, the tools and the sources the step reads.
  - A **number tile** shows the new value large, then two bars on one scale (orange now, grey before) when both values share a unit, then the old value, its status and period. Values stay verbatim; no deltas are computed. The value slide leads with the client outcome, one large tile and up to two rows.
  - The **evals meter** draws one cell per reference case, the passed ones filled, with the team's thresholds as ticks.
  - A **sources line** opens the proof images and links.
  - **Quotes** stay verbatim with their attribution.
  - The **access matrix** (Security) pairs each environment or system named in `security.agentAccess` with the sentence that names it, and marks read-only. It recognises common environments, common systems and the team's own tools and context sources from its M2 data.
  - The **people pictogram** (Adoption) appears only when `adoption.users` states “N of M”.
  - The **plans timeline** puts scaling, adoption and commercial plans on one line, each under the time words the source uses, such as “Next two months”.
  - **Coverage.** `check.py` warns about M2 answers the tour never shows (not on a card, not in the presenter's source notes, not on a sign). Proofs a card shows are listed in the presenter's notes with who confirmed them.
  - **Data boards in the 3D scene** carry one verbatim number each: the AI cost per work unit on the compute centre, the evals result with a cell per case on the evals court, the first measured change on the shipping dock, the unattended run on the autonomy station, and the team's own access sentences (a padlock on read-only ones) on the check station for Security.
  - Each of these blocks shows only verbatim fragments. None of them may invent a structure the source lacks.
- **Use the existing visual roles.**
  - Orange marks the primary action, the active step and the work item.
  - Blue marks AI: agent stations, agent chips and visors.
  - Warm tones mark people.
  - Steel marks systems.
  - Keep the neutral card surfaces, the Museo Sans / Inter font stack, and readable text on status chips in both themes.
- **Never put presenter material on the audience card.** `say` and `note` live in the presenter view (**S**), with talking points taken from the card, small pictures of this slide and the next, the time plan (`minutes` in the route), the slide list by chapter with skip toggles, the mode switches and a printable script.

**A client-specific tour** takes the client's look from its brand book ([brand](brand.md)): surfaces, type, radius, marks, motif, imagery and signature objects. The meanings above never change, and neither do the 3D forms: the brand recolours and adds, it does not restyle the factory. Never hand-edit the engine for one client; add a value to the brand book or an object to `objects.js` instead.

Preview a hero, a step outside, a step inside and a result at 1366×768 and at phone width with the [browser check](verification.md#browser-and-fact-checks) and its contact sheets. If the audience cannot see the object a card describes, shorten the card or choose a closer view.
