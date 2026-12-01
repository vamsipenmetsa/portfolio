"""Embed one team's M2 submission, an optional slide route and an optional client brand in the factory tour."""
import argparse
import json
import re
import sys
from pathlib import Path
from shutil import copymode
from tempfile import TemporaryDirectory

from route import check_catalog, read_route, slide_entries, slide_fields
import brand as brand_book
import offline3d
from tour_data import read_json, read_team, renderer_sha256


TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "factory-tour.html"
SOURCES = TEMPLATE.parent / "src"
VENDOR = TEMPLATE.parent.parent / "vendor"


def embed(html, element_id, placeholder, value):
    tag = f'<script type="application/json" id="{element_id}">'
    marker = f"{tag}{placeholder}</script>"
    if html.count(marker) != 1:
        raise ValueError(f"Missing or repeated template slot: {element_id}")
    payload = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    # Keep literal </script> in source data inside this JSON block.
    payload = payload.replace("<", r"\u003c")
    return html.replace(marker, f"{tag}{payload}</script>")


def inline_sources(html):
    """Replace each /*@src:name*/ marker with assets/src/name (the line, the deck and the 3D library)."""
    def put(match):
        part = SOURCES / match.group(1)
        if not part.is_file():
            raise ValueError(f"Missing template source: {part}")
        text = part.read_text(encoding="utf-8")
        if "</script" in text.lower():
            raise ValueError(f"{part.name} must not contain a closing script tag.")
        return text
    out = re.sub(r"/\*@src:([\w.-]+)\*/", put, html)
    if "@src:" in out:
        raise ValueError("An include marker was left in the template.")
    return out


def renderer():
    return inline_sources(TEMPLATE.read_text(encoding="utf-8"))


def bundle_renderer(html):
    return offline3d.inline_three(html, str(VENDOR))


BRAND_CSS_SLOT = '<style id="tour-brand-css"></style>'


def embed_brand(html, pack, team=None):
    """Check the brand book, then put its theme in the tour-brand slot and its CSS in the head."""
    from brand_theme import theme
    problems = brand_book.check(pack, team)
    errors = [p for p in problems if p["level"] == "error"]
    for p in problems:
        if p["level"] != "error":
            print(f"Brand {p['level']}: {p['text']}", file=sys.stderr)
    if errors:
        raise ValueError("The brand book has errors:\n" + "\n".join(f"- {p['text']}" for p in errors))
    payload, css, report = theme(pack, html)
    if "</style" in css.lower():
        raise ValueError("The brand CSS must not contain a closing style tag.")
    if html.count(BRAND_CSS_SLOT) != 1:
        raise ValueError("Missing or repeated template slot: tour-brand-css")
    size = sum(report["assets"].values())
    if size > brand_book.ASSET_BUDGET:
        print(f"Brand warning: {size / 1e6:.1f} MB of brand assets (budget {brand_book.ASSET_BUDGET / 1e6:.1f} MB).", file=sys.stderr)
    if payload["client"]["status"] != "approved":
        print(f"Note: the {payload['client']['name']} brand book is a draft. Show the brand board and approve it before release.", file=sys.stderr)
    html = html.replace(BRAND_CSS_SLOT, f'<style id="tour-brand-css">{css}</style>')
    return embed(html, "tour-brand", "null", payload)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("source", type=Path, help="Extracted M2 team-data JSON")
    cli.add_argument("output", type=Path, help="Destination HTML file")
    cli.add_argument("--route", type=Path, help="Ordered list of one-based preview slides, or {line, slides}")
    cli.add_argument("--catalog", type=Path, help="Validate selections against slides.json from the full preview")
    cli.add_argument("--brand", type=Path, help="A client brand book folder (brands/<slug>) for a client-specific look")
    cli.add_argument("--cdn", action="store_true", help="Load three.js from the CDN instead of putting it inside the file (smaller, needs the internet)")
    args = cli.parse_args()
    try:
        if args.output.suffix.lower() not in {".html", ".htm"}:
            raise ValueError("Use an HTML output filename.")
        inputs = [TEMPLATE, args.source, *SOURCES.glob("*")] + ([args.route] if args.route else [])
        if args.catalog:
            inputs.append(args.catalog)
        if any(args.output.resolve() == p.resolve() for p in inputs):
            raise ValueError("Choose a destination different from the inputs and template.")
        team = read_team(args.source)
        template = renderer()
        route = read_route(args.route, team) if args.route else None
        if args.catalog:
            check_catalog(read_json(args.catalog), team, route, renderer_sha256(template))
        for entry in slide_entries(route) or []:
            fields = slide_fields(entry)
            if "body" in fields:
                print(f"Note: slide {fields['slide']} replaces the native card body, including its evidence. "
                      "Use lead to add a line above the existing card.", file=sys.stderr)
        html = embed(template if args.cdn else bundle_renderer(template), "team-data", "{}", team)
        if args.route:
            html = embed(html, "tour-route", "null", route)
        if args.brand:
            html = embed_brand(html, args.brand, team)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=args.output.parent) as staging:
            pending = Path(staging) / "tour.html"
            pending.write_text(html, encoding="utf-8")
            if args.output.is_file():
                copymode(args.output, pending)
            pending.replace(args.output)
    except (OSError, ValueError) as error:
        cli.exit(1, f"Error: {error}\n")
    print(args.output)


if __name__ == "__main__":
    main()
