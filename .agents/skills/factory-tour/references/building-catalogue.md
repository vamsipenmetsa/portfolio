# Native slides and where they sit

Use this guide to choose a view for an audience question. Take the actual positions and titles from the run's `slides.json`, since slides depend on the source and layout.

| Native title | Place | Appears when | Audience question | M2 fields |
| --- | --- | --- | --- | --- |
| The team's name (cover) | HQ | Always | Who is this team? | `team` |
| The factory | The plant, wide view: schema of the line and up to three before → after numbers | Always | What does the team deliver, and what changed? | `production.summary`, `stages[].metrics`, `quality` |
| What it took to reach production | Main gate | `production.unblocked` | What had to be unblocked? | `production.unblocked` |
| How a run starts | Dispatch office | `automation.trigger`, `home` or `whoElse` | How does work start, and who runs it? | `automation` |
| Follow one *unit* through every step | The line, the item waits at the start | A flow exists | What is the whole route? | `architecture.summary`, `automation.flow` |
| Each step's text, *step i of n* | The step's station, outside | One per ungrouped station | What changes hands here? | `automation.flow[i]` |
| Inside the *station* (or the step's text inside a cell) | The station's interior | One per flow step | How is the step done? | `automation.flow[i]`, `stages[].tools`, `coverage.sources` |
| *Cell*: steps *a–b* | An agent cell, outside | A station groups several steps | Which agent steps run together? | The grouped `automation.flow` fields |
| The business value | Shipping dock, the finished item arrives | Always | What reached the client? | `northStar.clientOutcome`, `quality`, `impact` |
| Demo | The line, the item runs it end to end | Always | Can we see the whole run? | `demo`, `adoption.proof` |
| *Stage*: what changed | Engineering metrics wall, QA clock, or the matching station | Stage with metrics | What did the stage measure? | `stages[].metrics` |
| Evals | Proving ground | `coverage.evals` or `thresholds` | How is the output checked? | `coverage` |
| Security | Control room | Always | What protects the client? | `security` |
| Autonomy | Control room, limits console | `autonomy.unattended` or `limits` | What runs without a person? | `autonomy` |
| The context the agents read | Context library | `coverage.contextFeed` or `sources` | Where do the rules come from? | `coverage` |
| Context problems and fixes | Reading room | `coverage.contextProblems` or `feedback` | What went wrong with the context? | `coverage` |
| What it costs | AI compute centre | Always | What does it cost? | `costs` |
| The client | Client office | Always | What does the client say? | `customer` |
| `adoption.users` when it is one short line, otherwise Adoption and scale | Partner hub | Always | Who uses it beyond the team? | `adoption` |
| Plans | New build | Any `plan` field | What comes next? | `plan` |
| What we learned | Training centre | `learnings` or `advice` | What did the team learn? | `learnings` |
| The first `extra` heading when it is short, otherwise Anything else to show | Visitor screen | `extra` or `other.proof` | Is there anything else to show? | `extra`, `other.proof` |
| Thank you | The plant, closing view | Always | What should we discuss? | `team` |
| **Appendix**: AI maturity *n* of 3, The five programme numbers, The dashboards behind the numbers, *n* of 7 additional points claimed | Maturity tower, Results centre, Results room, Trophy pavilion | Always (dashboards with image proof) | Programme review questions | `northStar` levels, `keyNumbers`, proof images, `claims` |

- **The line is one block.** Step slides follow `automation.flow` without interruptions, and stations stand left to right in that order. The check fails a route that goes back in the flow.
- **Stations by actor and 8 bespoke architectures.** Every functional `kind` renders an unmistakable exterior silhouette: `analysis` (limestone research observatory with timber louvers and dome skylight), `test` (white barrel-vault QA cleanroom), `review` (cantilevered critique studio with glowing optical inspection ring), `build` (north-light sawtooth robotics & code foundry with yellow gantry), `intake` (cylindrical glass dispatch rotunda), `decision` (cedar-fin executive boardroom with rooftop sky-garden pergola), `output` (emerald automated release terminal), and `check` (twin-pylon verification gatehouse with rooftop radome).
- **Central courtyard & industry campuses.** The central plaza `(11.5, 17)` showcases a low-profile (`< 3.8 m`) client brand sculpture or team essence emblem, while outer yards adapt automatically to `'finance'`, `'medtech'`, `'digital'`, `'tech'`, or `'industrial'`.
- **Presenter modes.** The presenter view and the keys switch the short tour (`?story=1` or **M**) and Before AI (`?before=1` or **C**): the belt slows, people with papers stand where the robot agents work, the picture loses its colour and a badge names the old number. The audience's frame shows no switches.
- **People wear the <epam> logo** on their shirts. A building, station or truck shows the client's logo once; further signs on it keep their words only.
- **Every kind of step has its own object inside:** a ticket printer (intake), a lock arch with red and green lamps and a barrier (check), a packing machine (output), a code wall (build), a standing magnifier (review), sticky notes and shelves (analysis), approve and revise lamps (decision), an in-tray (human intake). A gate's own sign leaves the shot while the camera is inside.
- **Section labels repeat.** “The line” covers many slides, so never use a section label as a stop name.
- **Programme material** sits in the appendix. Include it in the main route only when the audience reviews the programme.
- **Shipping label.** The dock's sign shows the last output step in the source's words, and the truck carries the client's name.
