# Scenario handoff

**Title and takeaway** — Name the team and the one-sentence takeaway the audience should remember. Include audience and timing when they affect the route.

**The work item** — Name the input and trace it in one line to its documented endpoint. Label the handoffs with the actors from the source. If the pipeline branches, show what triggers each branch.

**Opening and close** — Write the first spoken line: the problem or the change, then the unit of work to follow. Write the closing line: the takeaway and one question.

**Tour stops** — Put the rows in presentation order. Take each position and native title from this team's slide list. A short tour can reuse a few of the native slides.

| Slide | Card | Say | Note | Source (`src`) |
| --- | --- | --- | --- | --- |
| 1 · *team name* | `lead`: the change in one line, when the tagline does not state it | The opening line | | M2 field or proof item |
| *n* · *native step title* | Native | What this handoff shows the audience | A caveat or likely question, if any | `automation.flow[i]` |
| *n+1* · Inside the *station* | Native | How the step is done, in the source's words | | `automation.flow[i]`, `stages[k].tools` |
| *n* · *native result title* | Native, or `lead`: the supported result | The result in the audience's terms | Measurement window, status and wording to avoid | M2 field or proof item |
| *n* · Thank you | Native | The takeaway and one question | Backup slides for likely questions | |

Replace the sample rows with the selected team's stops. Add a room visit, measured comparison, demo replay or quote where it advances the story.

- **Card** says what changes on the native card. “Native” keeps it as built. `title` and `lead` adjust it and keep its evidence. `body` replaces it and needs a reason after the table.
- **Say** is read aloud. **Note** is for the presenter only. Move instructions and warnings out of Say.
- Add a brief timing cue when needed.
- Refer to another slide by its title, never by its number.
- Fill **Source** for every row. It becomes the entry's `src` and the fact check holds the row's numbers to it.

**What each step produces** — One line per flow step with its `kind` when the builder's guess is wrong, its `out` in the source's words and its source field. This becomes the route's `line.steps`.

After the table, list each `body` replacement with its reason, any material source ambiguity, and any missing asset, so the builder knows which wording or visual is safe to use.

Use the [route format](route.md) to turn the rows into the builder’s JSON.
