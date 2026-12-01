# Northwind Claims

This route draws from the supplied Northwind v0.14.2 demo and shows the full pattern: the line as one block, every step outside and inside, presenter lines with sources, and backup slides after Thank you. All names, metrics and proof belong to the Northwind example. Build a full preview with the route's line settings before generating the catalogue. The selected positions and native titles come from that preview. The matching route is [northwind-route.json](northwind-route.json).

**Takeaway.** The claims team moved story writing and coding onto a shared line. An engineer still decides whether to approve each change.

**Work item.** A Jira story with the `ai-story` label starts the run (system) → a story and acceptance criteria (agent) → code, tests and an open merge request (agent) → SonarQube and team rules (system) → review and approval (person).

**What each step produces** (the route's `line` section): step 1 a Jira ticket labelled ai-story · step 2 a story and its acceptance criteria · step 3 code, tests and an open merge request · step 4 a merge request gated by SonarQube and the team's rules · step 5 a reviewed and approved merge request (station renamed “Engineer review”). Each cites `automation.flow[i]`.

**Opening and close.** Open on the 6.1-day wait and the gaps QA found a week later, then follow one story. Close on the engineer's decision and ask which step to replay.

| Preview slide | Card | Say | Note | Source |
| --- | --- | --- | --- | --- |
| 1 · Northwind Claims | `lead`: “Ticket to merge request in 3.4 days instead of 6.1.” | The opening line | | `context.baseline`, `stages[0].metrics[0]`, `northStar.shiftFrom` |
| 5 · Follow one story through every step | Native | The whole line in one sentence | | `automation.flow`, `automation.trigger` |
| 6, 7 · Step 1 outside and inside | Native | The label starts a GitLab CI job | Who else runs it: the backup slide How a run starts | `automation.flow[0]`, `automation.trigger` |
| 8, 9 · Step 2 outside and inside | Native | The story agent reads the sources and writes the story | | `automation.flow[1]`, `architecture.summary`, `coverage.sources` |
| 10, 11 · Step 3 | Native | Code, tests and a merge request | | `automation.flow[2]`, `stages[0].tools` |
| 12, 13 · Step 4 | Native | SonarQube and the rules gate the change | | `automation.flow[3]` |
| 14, 15 · Step 5 | `lead` on 14 | An engineer decides | Do not describe other approvers | `automation.flow[4]`, `security.review` |
| 16 · The business value | Native | Defects escaping to UAT fell from 9 a sprint to 4 | The 3.4-day clock stops at the merge request | `quality`, `northStar.clientOutcome` |
| 17 · Demo | Native | The recording: story to merge request in twelve minutes | Recorded on 14 October 2026 | `demo`, `adoption.proof[0]` |
| 18 · Engineering & Coding: what changed | Native | 6.1 days to 3.4; about 60 percent of stories, an estimate | Baseline sprints 36 to 40, comparison 41 to 44 | `stages[0].metrics`, `context.baseline` |
| 26 · The client | Native | The head of claims, 2 October | | `customer.feedback[0]` |
| 31 · Thank you | Native | Takeaway and one question | Backup slides follow | |
| 4, 20, 21, 22, 25, 27 · Backups | Native | | | |

**Fact check.** The deterministic check passed. The independent reviewer found three distorted or unsupported lines in the first draft:

- “no form, no hand-off email” was not in the source;
- the story agent was credited with the engineering stage's tools;
- “nothing reaches the client without this approval” overstated the endpoint, which in the source is the merge request.

All three were corrected to the source's wording. The engine change that came out of the review is that an inside slide lists a stage's tools only for a step of that stage.

The independent review also corrected the scope of two claims. The story agent reads Jira and Confluence at this step. The SonarQube gate precedes formal engineer review.
