# Verify and release the tour

Use the run's `candidate.html` and `team.json`. The browser scripts use Python Playwright and its Chromium browser with WebGL and network access for Three.js. Pillow enables contact sheets. The presenter needs a WebGL-capable browser, access to Three.js on jsDelivr and permission to open the presenter pop-up. Proof links may have separate access requirements.

## Browser and fact checks

From the repository root with `S` and `RUN` set as in [the skill](../SKILL.md), run:

```sh
python3 "$S/check.py" "$RUN/candidate.html" --json "$RUN/browser.json" --shots "$RUN/shots"
python3 "$S/factcheck.py" "$RUN/candidate.html" --out "$RUN"
```

- Confirm that the cover, selected slides and final stop match the brief. Use the screenshots to check that each subject is visible beside its card and its station shows the correct actor. The automated check walks all slides and verifies line order, WebGL, camera targets, desktop cards, the phone viewport, navigation and the presenter controls.
- Compare measurements with their original endpoints, periods, units and measured or estimated status. The deterministic fact check reports unsupported numbers or quotes and sends wording that needs judgment to `claims.md`. See [source checks](consistency-checks.md) for the evidence rules.
- If Chromium cannot open the file, try the client's browser to diagnose file access, WebGL and script loading. The candidate stays pending while an automated report is missing or failing.
- For a branded tour the browser check also reports `brand` in `browser.json`:
  - **errors:** the client's mark is missing from the header or cover, card text is below WCAG AA in light or dark, or a brand object fails to build;
  - **warnings:** a brand face fell back to a system font, the hero image does not decode, an object found no place, coplanar faces (`z-fight`), the file is above 3 MB, or the brand book is a draft.
  Compare the screenshots with the [brand board](brand.md#b5--check-and-show-the-brand-board). The brand changes surfaces, type, marks and objects; agent stations stay blue, people warm, systems steel, and the work item's band and pin orange.

## Independent wording review

Give **one fresh reviewer** `claims.md` and `team.json`. Use a subagent with fresh context or an independent human when delegation is unavailable. The reviewer checks each claim against the source and returns `factcheck-review.json` in the run directory. The main agent owns corrections, reruns and release.

```json
{
  "candidate_sha256": "<copy from claims.md>",
  "verdicts": [
    {
      "id": "<claim ID>",
      "verdict": "supported",
      "src": "automation.trigger",
      "quote": "<short verbatim excerpt from that field>",
      "reason": "<why this evidence supports the wording>"
    }
  ]
}
```

Return one verdict for every claim ID. Use `supported`, `distorted` or `unsupported`. For a distortion, explain the changed scope, endpoint, period, measured or estimated status, or tense. Cite the source field and quote where available. A native card or pin label with no factual assertion can use `"classification": "ui-label"` and a reason without a quote. An empty claim list uses an empty verdict array.

Fix blocking issues at their source in the route or renderer. Rebuild and repeat verification on the new candidate. Unsupported or distorted visible and spoken claims block release. Presenter-only note findings appear as warnings.

## Promote and hand off

```sh
python3 "$S/release.py" "$RUN" "$DEST"
```

Use `--unique` for the default `output/<team-slug>-tour.html` so a collision gets a numbered sibling. For an explicitly requested update, use `--replace`. The script checks the reports against the candidate and writes the readable `factcheck-review.md` in the run directory. It refuses a tour whose embedded brand book is a draft: approve the brand book, rebuild the candidate and verify it again.

Reopen the released file and confirm the team, slide count and last stop. Share the HTML path, browser requirements and both fact-check reports. For a branded tour, also share the brand book's path, its status and `brandbook.html` or `brandbook.pdf`. Give the presenter the controls:

- **← / →** to navigate, or a slide number and **Enter** to jump.
- **S** for the presenter view with spoken lines, talking points, notes, sources, small pictures of this slide and the next, the time plan and the mode switches.
- **M** short or full tour, **C** Before AI, **V** inside or facade of a station, **R** replay the delivery drive.
- **B** to black out the screen and **F** for full screen.

Share the tour tab or window to keep the presenter view private.
