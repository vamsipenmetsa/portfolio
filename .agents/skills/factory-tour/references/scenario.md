# Write the tour scenario

Start with the run's M2 snapshot, content brief and route draft. Carry forward the user's audience, runtime and required stops. For a general presentation, write in English for a mixed business and technical audience.

1. **Find the story.** Name the problem, one work item to follow and the change the team can demonstrate. Write one takeaway in the team's vocabulary. Start at `northStar.shiftFrom`, `context.baseline` or `production.summary`.
2. **Trace the work.** Follow `automation.flow` in the recorded order and name what each step produces in `line.steps`. Carry the item to the documented endpoint, such as a reviewed proposal, merge request or release. Explain parallel work at a separate stop if it matters to the audience.
3. **Select the stops.** Use the positions and native titles in `slides.json`. Keep the line together and show each step's interior unless the brief limits the tour. Use the [slide catalogue guide](building-catalogue.md) to match evidence to audience questions. Put backup material after Thank you. Keep the native order when the user asks for the full tour.
4. **Write the spoken arc.** Open with the stakes and the work item. Give each stop a short spoken line about what changes. Close on the takeaway and one question for the room. For example, “A claims story took 6.1 days to reach a merge request, and QA found the gaps a week later. Follow one story to see where that changed, and where an engineer still decides.”
5. **Keep evidence attached.** Use the [route format](route.md) to preserve native cards and cite M2 fields. Qualify endpoints, periods, units and measured or estimated status. Put caveats and likely questions in presenter notes. Refer to backup slides by title so the references survive reordering. Check wording against the [source checks](consistency-checks.md).

The build consumes `route.json`. Use the [scenario template](scenario-template.md) if the user also requests a Markdown scenario. See the [Northwind example](../examples/northwind-example.md) for a worked route with evidence and presenter notes.
