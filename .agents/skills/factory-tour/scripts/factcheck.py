"""Check rendered facts against the M2 submission and prepare claims for independent review."""

import argparse
import json
import re
import time
from pathlib import Path

from route import ROUTE_TEXT, line_spec, slide_entries, slide_fields
from tour_data import embedded, flatten, flow_indices, norm, numbers, resolve, sha256, source_sha256

# structure, not data: step numbers and the programme's own scales and point values
STRUCTURE = [re.compile(p, re.I) for p in (r"\bsteps? \d+(?:\s*[–-]\s*\d+)?(?: of \d+)?", r"^\s*\d+(?:[–-]\d+)?\s*$", r"\b\d+ of 7 additional points", r"[+]\d(?:\.\d)?(?: to \d)?",
                                      r"\bof 3\b", r"\blevel [123]\b", r"\bAI maturity \d(?:\.\d)? of 3\b", r"\bMilestone \d\b", r"\bslides? \d+\b", r"\bMission 2026\b", r"\bAI/RUN\b")]


def strip_structure(text):
    for p in STRUCTURE:
        text = p.sub(" ", text)
    return text
WORD = re.compile(r"[A-Za-z][A-Za-z'’-]+")


def collect(path, timeout=8.0):
    from playwright.sync_api import Error, sync_playwright

    pages = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=["--ignore-gpu-blocklist", "--enable-gpu"])
            page = browser.new_page(viewport={"width": 1600, "height": 900}, reduced_motion="reduce")
            page.goto(path.as_uri(), wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function("window.__tour && window.__tour.slides().length > 0", timeout=60000)
            slides = page.evaluate("window.__tour.slides()")
            flow = page.evaluate("window.__tour.flow()")
            signs, seen_worlds = {}, set()
            for k in range(len(slides)):
                page.evaluate(f"window.__tour.go({k})")
                end = time.time() + timeout
                while time.time() < end and not page.evaluate("window.__tour.settled()"):
                    time.sleep(0.08)
                time.sleep(0.2)
                text = page.evaluate("window.__tour.text()")
                state = page.evaluate("window.__tour.state()")
                if state["world"] not in seen_worlds:
                    seen_worlds.add(state["world"])
                    signs[state["world"]] = page.evaluate("window.__tour.signs()")
                pins = page.evaluate("""() => [...document.querySelectorAll('#pins .pin')]
                        .filter(p => p.style.visibility !== 'hidden' && p.offsetWidth)
                        .map(p => (p.querySelector('span') || p).textContent)""")
                pages.append({"text": text, "pins": pins})
            browser.close()
    except Error as error:
        raise ValueError(f"Could not collect facts in Chromium: {error}") from error
    return slides, flow, pages, signs


def run(path, out, candidate=None):
    if candidate is None:
        candidate = path.read_bytes()
    digest = sha256(candidate)
    html = candidate.decode("utf-8")
    data, route = embedded(html, "team-data"), embedded(html, "tour-route")
    corpus = [norm(text) for _, text in flatten(data)]
    blob = "\n".join(corpus).lower()
    source_numbers = set().union(*(numbers(text) for text in corpus))
    slides, flow, pages, signs = collect(path)
    selected = slide_entries(route)
    if not slides or len(slides) != len(pages) or (selected is not None and len(selected) != len(slides)):
        raise ValueError("The browser did not return the expected slides for the fact check.")
    selected = [slide_fields(entry) for entry in selected] if selected is not None else [{} for _ in slides]
    outputs = {step["step"]: step for step in line_spec(route).get("steps", [])}
    claims, errors, warnings = [], [], []
    seen_pins, seen_claims = set(), set()

    def add(slide, where, text, status, why="", src=()):
        claim = {"slide": slide, "where": where, "text": text, "status": status, "why": why, "src": list(src)}
        claim["id"] = source_sha256(claim)[:16]
        if claim["id"] in seen_claims:
            return
        seen_claims.add(claim["id"])
        claims.append(claim)
        line = f"Slide {slide} · {where}: {why} — “{text[:140]}”"
        if status == "error":
            errors.append(line)
        elif status == "warning":
            warnings.append(line)

    def verbatim(text):
        t = norm(text).rstrip("…").strip().strip("“”\"").rstrip("…").strip()
        return not t or t.lower() in blob

    def check_copy(slide, key, text, paths):
        cited_numbers = set().union(*(numbers(value) for p in paths for node in resolve(data, p)
                                      for _, value in flatten(node)))
        nums = numbers(strip_structure(text))
        outside = sorted(nums - source_numbers)
        uncited = sorted(nums - cited_numbers) if paths else []
        if outside:
            add(slide, key, text, "warning" if key == "note" else "error",
                f"number(s) {', '.join(outside)} not in the source", paths)
            return
        if uncited:
            add(slide, key, text, "warning", f"number(s) {', '.join(uncited)} are not in the cited fields", paths)
        add(slide, key, text, "review", "authored copy; confirm the wording against the source", paths)

    for slide, page, entry in zip(slides, pages, selected):
        n = slide["i"]
        authored = {key: norm(entry.get(key)) for key in ROUTE_TEXT}
        displayed_copy = {authored[key] for key in ("title", "lead", "body")}
        parts = [norm(part) for part in page["text"]["parts"]]
        step = slide.get("step")
        output = outputs.get(step + 1, {}) if step is not None and slide["kind"] in ("step-in", "step-out") else {}
        out_text = norm(output.get("out"))
        if out_text and out_text in parts:
            check_copy(n, "step out", out_text, output.get("src", []))
            displayed_copy.add(out_text)

        for part in parts:
            if part in displayed_copy:
                continue
            missing = sorted(numbers(strip_structure(part)) - source_numbers)
            if missing:
                add(n, "card", part, "error", f"number(s) {', '.join(missing)} not in the source")
            elif len(WORD.findall(part)) >= 6 and not verbatim(part) and part != slide["t"]:
                add(n, "card", part, "review", "paraphrase; confirm the wording against the source", slide.get("src", []))
            else:
                add(n, "card", part, "ok", "source text or native label")
        for quote in page["text"]["quotes"]:
            q = norm(quote["text"]).rstrip("…").strip()
            if not verbatim(q):
                add(n, "quote", q, "error", "quote is not verbatim in the source")
            elif quote["who"] and not all(verbatim(w) for w in quote["who"].split(" · ")):
                add(n, "quote", quote["who"], "warning", "attribution not found verbatim")
            else:
                add(n, "quote", q, "ok", "verbatim quote")
        for key, text in authored.items():
            if text:
                check_copy(n, key, text, entry.get("src", []))
        for label in page["pins"]:
            pin = norm(label)
            if not pin or pin in seen_pins:
                continue
            seen_pins.add(pin)
            missing = sorted(numbers(strip_structure(pin)) - source_numbers)
            if missing:
                add(n, "pin", pin, "error", f"number(s) {', '.join(missing)} not in the source")
            elif not verbatim(pin):
                add(n, "pin", pin, "review", "confirm any claim in this label", slide.get("src", []))
            else:
                add(n, "pin", pin, "ok", "source text")

    for world, texts in signs.items():
        for text in texts:
            missing = sorted(numbers(strip_structure(text)) - source_numbers)
            if re.search(r"\bhttps?\b(?!://)", text, re.I):
                add(0, f"3D sign in {world}", text, "error", "a cut URL")
            elif missing:
                add(0, f"3D sign in {world}", text, "error", f"number(s) {', '.join(missing)} not in the source")
            else:
                add(0, f"3D sign in {world}", text, "ok", "sign")
    steps = [s["step"] for s in slides if s["kind"] in ("step-out", "step-in", "cell-out") and not s["appendix"]]
    if any(b < a for a, b in zip(steps, steps[1:])):
        add(0, "flow", str(steps), "error", "step slides go back in the flow")
    for s in slides:
        if s["kind"] in ("step-out", "step-in") and s["step"] is not None and flow and s["actor"] != flow[s["step"]]["actor"]:
            add(s["i"], "flow", s["t"], "error", f"actor {s['actor']} differs from the flow ({flow[s['step']]['actor']})")
    src_step = [data["automation"]["flow"][i]["step"] for i in flow_indices(data)]
    if [f["text"] for f in flow] != src_step:
        add(0, "flow", "", "error", "the tour's steps differ from automation.flow")

    if sha256(path.read_bytes()) != digest:
        errors.append("The tour HTML changed during fact collection. Run the check again.")

    out.mkdir(parents=True, exist_ok=True)
    report = {"candidate_sha256": digest, "errors": errors, "warnings": warnings, "claims": claims}
    (out / "factcheck.json").write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding="utf-8")
    review = [claim for claim in claims if claim["status"] == "review"]
    md = [f"# Fact check · {data.get('team', {}).get('name', '')}", "", f"Source: M2 JSON embedded in `{path.name}`.",
          f"Candidate SHA-256: `{digest}`", "",
          f"{len(claims)} items checked, with {len(errors)} errors, {len(warnings)} warnings and {len(review)} for review.", ""]
    if errors:
        md += ["## Errors", ""] + [f"- {error}" for error in errors] + [""]
    if warnings:
        md += ["## Warnings", ""] + [f"- {warning}" for warning in warnings] + [""]
    md += ["## Independent review", "", "Use claims.md and the run's team.json.", ""]
    (out / "factcheck.md").write_text("\n".join(md), encoding="utf-8")

    brief = [f"# Claims to verify · {data.get('team', {}).get('name', '')}", "",
             f"Candidate SHA-256: `{digest}`", "",
             "Use only the supplied M2 JSON as evidence. Judge scope, endpoint, period, measured versus estimated status and tense.",
             "Return factcheck-review.json with candidate_sha256 and a verdicts array. Each verdict has id, verdict "
             "(supported, distorted or unsupported), and a short reason. For a factual claim marked supported, include "
             "src (one M2 path) and quote (a short verbatim excerpt). For a UI label with no factual assertion, record "
             "supported with classification ui-label and explain why. Use that classification only for native card and pin labels.", ""]
    for claim in review:
        brief.append(f"- `{claim['id']}` · Slide {claim['slide']} · {claim['where']} — {claim['text']}")
        if claim["src"]:
            brief.append(f"  - Suggested source paths · {', '.join(claim['src'])}")
    if not review:
        brief.append("The automated check found no claims requiring a wording verdict. Return an empty verdicts array.")
    (out / "claims.md").write_text("\n".join(brief) + "\n", encoding="utf-8")
    return errors, warnings, len(claims), len(review)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("html", type=Path, help="Built factory tour HTML")
    cli.add_argument("--out", type=Path, help="Folder for factcheck.md, factcheck.json and claims.md (default: next to the HTML)")
    args = cli.parse_args()
    path = args.html.resolve()
    if not path.is_file():
        cli.exit(1, f"File not found: {path}\n")
    out = args.out or path.with_name(path.stem + "-factcheck")
    candidate = None
    try:
        candidate = path.read_bytes()
        errors, warnings, total, review = run(path, out, candidate)
    except (ImportError, OSError, ValueError) as error:
        out.mkdir(parents=True, exist_ok=True)
        failed = {"candidate_sha256": sha256(candidate) if candidate is not None else None,
                  "errors": [str(error)], "warnings": [], "claims": []}
        (out / "factcheck.json").write_text(json.dumps(failed, indent=1), encoding="utf-8")
        cli.exit(1, f"Fact check failed: {error}\n")
    for w in warnings:
        print(f"Warning: {w}")
    print(f"Checked {total} items: {len(errors)} errors, {len(warnings)} warnings, {review} for the reviewer agent. Report: {out / 'factcheck.md'}")
    if errors:
        cli.exit(1, "Fact check failed:\n" + "\n".join(f"- {e}" for e in errors) + "\n")


if __name__ == "__main__":
    main()
