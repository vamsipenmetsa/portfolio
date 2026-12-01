"""Write a source-grounded story brief and validate its route before building."""

import argparse
import json
import re
from pathlib import Path

from build import bundle_renderer, renderer
from route import ROUTE_TEXT, check_catalog, layout_settings, line_spec, read_route, slide_entries
from tour_data import embedded, flatten, flow_indices, numbers, read_json, read_team, renderer_sha256, resolve, source_sha256

BUDGET = {"title": 70, "lead": 25, "say": 70, "body": 40}


def preview_slides(html):
    from playwright.sync_api import Error, sync_playwright

    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=["--ignore-gpu-blocklist", "--enable-gpu"])
            try:
                page = browser.new_page(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
                page.goto(html.resolve().as_uri(), wait_until="domcontentloaded", timeout=60000)
                page.wait_for_function("window.__tour && window.__tour.slides().length > 0", timeout=20000)
                return page.evaluate("[window.__tour.slides(), window.__tour.flow(), window.__tour.line()]")
            finally:
                browser.close()
    except Error as error:
        raise ValueError(f"Could not read slides in Chromium: {error}") from error


def brief(args):
    data = read_team(args.team)
    html = args.preview.read_text(encoding="utf-8")
    source_hash = source_sha256(data)
    if source_sha256(embedded(html, "team-data")) != source_hash:
        raise ValueError("The preview contains a different M2 source. Rebuild it from this team JSON.")
    route = embedded(html, "tour-route")
    if slide_entries(route) is not None:
        raise ValueError("Use the full native preview to generate the slide catalogue.")
    preview_renderer = renderer_sha256(html)
    template = renderer()
    catalogue_renderer = renderer_sha256(template)
    if preview_renderer != catalogue_renderer and preview_renderer != renderer_sha256(bundle_renderer(template)):
        raise ValueError("The renderer changed. Rebuild the preview before generating the brief.")

    slides, flow, stations = preview_slides(args.preview)
    if args.preview.read_text(encoding="utf-8") != html:
        raise ValueError("The preview changed during inspection. Run the brief again.")
    original_indices = list(flow_indices(data))
    if len(original_indices) != len(flow):
        raise ValueError("The preview line does not match the M2 flow.")
    layout = layout_settings(route)
    catalog = {
        "source_sha256": source_hash,
        "renderer_sha256": catalogue_renderer,
        "layout": layout,
        "slides": [
            {
                "position": s["i"],
                "nativeTitle": s["t"],
                "kind": s["kind"],
                "step": s["step"] + 1 if s["step"] is not None else None,
                "appendix": s["appendix"],
            }
            for s in slides
        ],
    }
    line = line_spec(route)
    overrides = {step["step"]: step for step in line.get("steps", [])}
    draft = {"line": {**line, "steps": []}, "slides": []}
    md = [f"# Content brief · {data['team']['name']}", "",
          "Use the audience, runtime and required stops from the user's brief. Tie claims to M2 source paths "
          "and preserve their endpoints, units, periods and measured or estimated status. "
          "Put spoken words in `say` and presenter caveats in `note`. Refer to other slides by title.", "",
          "## What each step produces", ""]
    for step, source_index in zip(flow, original_indices):
        station = next((s["name"] for s in stations if step["i"] in s["steps"]), "")
        position = step["i"] + 1
        path = f"automation.flow[{source_index}]"
        md.append(f"- Step {position} · {step['actor']} · kind `{step['kind']}` · station {station} — “{step['text']}” (`{path}`)")
        draft["line"]["steps"].append({"step": position, "src": [path], **overrides.get(position, {})})
    md += ["", "## Native slides", ""]
    for s in slides:
        tag = " · appendix" if s["appendix"] else ""
        md.append(f"### {s['i']}. {s['t']}  [{s['kind'] or 'section'}{tag}]")
        paths = [path for path in s["src"] if resolve(data, path)]
        md.append(f"Cited by default: {', '.join(paths) or '—'}")
        for m in s["more"]:
            md.append(f"- **{m['label']}** (`{m['path'] or '—'}`): {m['text']}")
        md.append("")
        draft["slides"].append({"slide": s["i"], "nativeTitle": s["t"], "src": paths})

    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "content-brief.md").write_text("\n".join(md), encoding="utf-8")
    for name, payload in (("slides.json", catalog), ("route-draft.json", draft)):
        (args.out / name).write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote slides.json, content-brief.md and route-draft.json in {args.out} ({len(slides)} slides, {len(flow)} steps).")


def validate(args):
    data = read_team(args.team)
    route = read_route(args.route, data)
    if args.catalog:
        check_catalog(read_json(args.catalog), data, route, renderer_sha256(renderer()))
    slides = slide_entries(route) or []
    line = line_spec(route)
    source_numbers = set().union(*(numbers(t) for _, t in flatten(data)))
    errors, warnings = [], []

    def cited(src, where):
        vals = []
        for p in src:
            found = resolve(data, p)
            if not found:
                errors.append(f"{where}: src path `{p}` does not exist in the M2 JSON.")
            vals += [t for node in found for _, t in flatten(node)]
        return set().union(*(numbers(t) for t in vals)) if vals else set()

    for entry in slides:
        if not isinstance(entry, dict):
            continue
        where = f"Slide {entry.get('slide')}"
        nums = cited(entry.get("src", []), where)
        for key in ROUTE_TEXT:
            text = entry.get(key)
            if not isinstance(text, str):
                continue
            words = len(text.split())
            if key == "title" and len(text) > BUDGET["title"]:
                errors.append(f"{where}: title has {len(text)} characters (max {BUDGET['title']}).")
            elif key in ("lead", "say", "body") and words > BUDGET[key]:
                errors.append(f"{where}: {key} has {words} words (max {BUDGET[key]}).")
            if key == "note":
                if re.search(r"\bslides? \d+", text, re.I):
                    warnings.append(f"{where}: the note refers to a slide by number; use its title.")
                continue
            plain = re.sub(r"\bslides? \d+\b|\bsteps? \d+(?:\s*[–-]\s*\d+)?(?: of \d+)?", " ", text, flags=re.I)
            missing = sorted(numbers(plain) - source_numbers)
            uncited = sorted((numbers(plain) & source_numbers) - nums) if entry.get("src") else sorted(numbers(plain))
            if missing:
                errors.append(f"{where}: {key} has number(s) {', '.join(missing)} that the source does not contain.")
            elif uncited:
                errors.append(f"{where}: {key} has number(s) {', '.join(uncited)} outside its cited src fields.")
        if any(isinstance(entry.get(k), str) for k in ("title", "lead", "say", "body")) and not entry.get("src"):
            errors.append(f"{where}: written copy without `src`.")
    steps = {s.get("step"): s for s in line.get("steps", [])}
    for i, _ in enumerate(flow_indices(data), 1):
        s = steps.get(i)
        nums = cited(s.get("src", []), f"Step {i}") if s else set()
        if not s or not str(s.get("out") or "").strip():
            warnings.append(f"Step {i}: no `out` (what leaves the step).")
            continue
        if not s.get("src"):
            errors.append(f"Step {i}: `out` without `src`.")
        missing = sorted(numbers(s["out"]) - nums)
        if missing:
            errors.append(f"Step {i}: out has number(s) {', '.join(missing)} outside its cited fields.")
    for w in warnings:
        print(f"Warning: {w}")
    print(f"Validated {len(slides)} route entries and {len(steps)} step outputs: {len(errors)} errors, {len(warnings)} warnings.")
    if errors:
        raise ValueError("Content check failed:\n" + "\n".join(f"- {e}" for e in errors))


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = cli.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("brief", help="write slides.json, content-brief.md and route-draft.json")
    b.add_argument("team", type=Path, help="extracted M2 JSON")
    b.add_argument("preview", type=Path, help="the full preview built from it")
    b.add_argument("--out", type=Path, required=True, help="folder for the brief and the draft")
    v = sub.add_parser("validate", help="check a written route against the source")
    v.add_argument("team", type=Path, help="extracted M2 JSON")
    v.add_argument("route", type=Path, help="the route JSON")
    v.add_argument("--catalog", type=Path, help="Validate selections against slides.json from the full preview")
    args = cli.parse_args()
    try:
        if args.cmd == "brief":
            brief(args)
        else:
            validate(args)
    except (ImportError, OSError, ValueError) as error:
        cli.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
