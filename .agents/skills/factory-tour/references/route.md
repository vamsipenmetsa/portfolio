# Route format

Use the current full preview's `slides.json` when selecting stops. Copy each selected draft entry's one-based `slide` and exact `nativeTitle`. The builder also accepts a bare array of numbers or entries, and an object with just `line` for a preview with custom stations.

```json
{
  "line": {
    "steps": [
      {"step": 3, "kind": "build", "out": "Code, tests and an open merge request", "src": ["automation.flow[2]"]}
    ]
  },
  "slides": [
    1,
    {"slide": 4, "nativeTitle": "How a run starts", "say": "A Jira label starts the GitLab CI job.", "src": ["automation.trigger"]}
  ]
}
```

## Slide entries

| Field | Meaning |
| --- | --- |
| `slide` | One-based position in this preview. |
| `nativeTitle` | Expected preview title. Keep it when writing from the draft. |
| `title` | Audience heading, up to 70 characters. |
| `lead` | Up to 25 words above the native card or in place of the cover tagline. Keeps native evidence. |
| `body` | Up to 40 words replacing the full card, including its metrics, quotes and proof links. Use one of `body` or `lead`. Record the reason for replacing a card when handing off a scenario. |
| `say` | Up to 70 spoken words in the presenter view. |
| `note` | Presenter-only caveats and reminders. |
| `src` | Paths to the M2 fields supporting authored copy. Use paths such as `stages[0].metrics[0]`. A native-only selection can use its number alone. |

## Presenter plan

An optional top-level `"minutes": 20` gives the presenter view its time plan, shared out over the main slides. Without it the plan assumes 40 seconds a slide.

## Line settings

Set optional `line.merge` to `true` to group compatible neighbouring steps or `false` to give each step a station. Omit it for automatic grouping.

Each entry in `line.steps` uses a one-based `step` in the displayed flow. `kind` can be `intake`, `analysis`, `build`, `test`, `review`, `check`, `decision` or `output`. Override it when the renderer's inferred kind is wrong. Use `name` (up to 22 characters) to rename the station. Use `out` for what the step produces and `src` for its evidence. The source paths index the original M2 arrays, starting at zero.

Use the final `merge`, `kind` and `name` settings for the full preview. For a custom layout, save these settings as a line-only JSON object and pass it to `build.py --route` when generating `preview.html`. The brief preserves those settings in the draft. You can fill in `out` and `src` after generating the catalogue. Source, layout or renderer changes require a fresh catalogue. See the [Northwind route](../examples/northwind-route.json) for a complete example.
