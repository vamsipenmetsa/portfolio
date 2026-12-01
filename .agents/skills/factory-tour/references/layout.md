# Place the story in the factory

Use the full preview to inspect the line and views. See the [route format](route.md) for station overrides and the [slide catalogue guide](building-catalogue.md) for alternate stops.

## The line

The conveyor in the middle of the plant is built from `automation.flow`, one station per step, left to right in the team's order. The work item only travels forward; when the presenter jumps back, it reappears just before the target station and drives in.

| Step actor | Station outside | Station inside |
| --- | --- | --- |
| Person | A glass room with a canopy, people at a desk facing the belt, a green decision lamp | A meeting table with people, a wall screen with the step, approve and revise lamps, a person receiving the item |
| Agent | A saw-roof cell with a glass front and lit screens, robot agents with role badges (BA, DEV, QA, REVIEW) at consoles, robot arms over the belt, compute and context pipes from the back row | One workstation per step: an agent at a console, an arm at the belt and a wall board with the step. Kind props: bookshelves for analysis, code screens for build, an LED test rack for test, an inspection gantry and a reject bin for review |
| System | An arch over the belt with a scanning light and a check sign, a control house, a reject bin (or packages for an output) | Scanner arches over the internal belt, a control cabinet, a reject chute or a packing machine |

- **Any length of flow.** The same rules hold for every team, applied in order:
  1. Up to 8 steps: one station per step.
  2. Above 8 steps: consecutive agent steps in one phase share a cell, at most 3 steps per cell.
  3. Still above 12 stations: consecutive steps of the same actor and phase share a station, at most 3 per station.
  4. Still too long for the site: consecutive steps of one phase form work bays, growing from 3 up to 6 steps until the line fits, and every workplace in a bay shows its own actor.
  5. Finally the line scales down, to 0.42 at most, to stay inside the fence.

  Tested with 0, 1, 3, 4, 5, 6, 7, 9, 15, 20, 30 and 60 steps, mixed and single actors, three phases, missing fields and very long step texts. A flow without steps gets no line slides; the engine never invents a step. Phases come from a step prefix in any common form: `Dev: …`, `Dev - …`, `Dev — …` or `[QA] …`. A numbered prefix such as `Step 3:` is not a phase.
- **The item.** It gains a layer per step: a ticket card, story sheets, a code block, a test ring, a review lens, a check band, a decision stamp, and a wrap at an output. A pin above it names the unit of work.
- **The shipping dock** closes the line. Its sign carries the last output step and the truck the client's name.
- **Framing.** Station shots frame into the free area right of the card. Buildings that stand between the camera and the station fade out for that shot.
- **The corridor.** Nothing tall stands between the camera and the line: the crane site sits in the front row, and the dispatch office keeps a low mast at the start of the line. Keep it that way when adding buildings or props, and use only low props between the line and the second row.

## Other places

| When the presenter explains… | Show this view |
| --- | --- |
| Who the team is | The HQ cover |
| The whole route | The line overview, then each station outside and inside |
| What a stage measured | The Engineering room's metrics wall or the QA room's clock |
| Controls | The proving ground (evals) and the control room (security, autonomy) |
| Context | The context library and the reading room |
| Why it matters | The shipping dock, the AI compute centre (cost), the client office, the partner hub, the new build (plans) |

To check the object library, open any built tour with `?gallery` after the file name. Every station type, person pose, agent role, work item stage and prop stands in one scene with its name.

For the objects in code, see [lib.js](../assets/src/lib.js) (people, agents, the work item, props, the filler and the gallery), [line.js](../assets/src/line.js) (stations, interiors, framing and fading) and, in [the template](../assets/factory-tour.html), `makePlant()` for the other buildings and `makeRoom(` for the shared rooms.
