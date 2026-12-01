"""Walk a built factory tour in Chromium: list its slides, check the line's order, every card and every shot.

Errors (exit code 1): a page error, no WebGL, steps out of order or missing from the line, a station with more than
six steps, a line that runs past the site, a station that would make the crate travel back, a missing camera target,
a card that scrolls, presenter notes on the audience card, a shot whose subject is hidden (< 70% visible) or sits
under the card (> 25%), broken navigation or presenter view. Warnings: long cards and titles, a step without an
inside view, pins that leave the screen.

A branded tour (built with --brand) is also checked for its brand: the client's mark in the header and on the cover
(error), rendered contrast of card text in light and dark (error), brand objects that fail to build (error), a brand
face that fell back to a system font, a hero image that does not decode, objects left unplaced, coplanar faces
(z-fight) and a file above 3 MB (warnings). The results go under "brand" in the JSON report.
"""

import argparse
import json
import re
import time
from pathlib import Path

from tour_data import sha256

MAX_WORDS = 45
LONG_TITLE = 90
DECK_BYTES = 3_000_000

CONTRAST_JS = r"""() => {
  const rgb = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return {r:v[0], g:v[1], b:v[2], a:v.length > 3 ? v[3] : 1}; };
  const lum = c => { const f = x => { x /= 255; return x <= .04045 ? x/12.92 : ((x + .055)/1.055)**2.4; }; return .2126*f(c.r) + .7152*f(c.g) + .0722*f(c.b); };
  const over = (c, bg) => ({r:c.r*c.a + bg.r*(1 - c.a), g:c.g*c.a + bg.g*(1 - c.a), b:c.b*c.a + bg.b*(1 - c.a), a:1});
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } } let bg = {r:255, g:255, b:255, a:1}; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05)/(Math.min(x, y) + .05); };
  const out = [];
  for (const [name, sel, min] of [['title', '#dk h2', 3], ['text', '#dk .lede, #dk p:not(.lbl):not(.place)', 4.5], ['label', '#dk .lbl, #dk .place', 4.5], ['accent', '#dk .place b, #dk .next', 4.5], ['next button', '#sNext', 4.5], ['team', '#dkTeam', 4.5]]) {
    const el = [...document.querySelectorAll(sel)].find(e => e.offsetWidth && (e.textContent.trim() || e.querySelector('svg'))); if (!el) continue;
    const fg = rgb(getComputedStyle(el).color); if (!fg) continue; const bg = bgOf(el), r = ratio(over(fg, bg), bg);
    out.push({name, ratio:Math.round(r*100)/100, min});
  }
  return out;
}"""

FONT_JS = r"""(faces) => { const c = document.createElement('canvas').getContext('2d'), t = 'Hamburgefonstiv 0123 AaBbQq';
  return faces.map(f => { const m = f.match(/^(\d+)\s+\S+\s+(.+)$/); if (!m) return {face:f, ok:true}; const w = (fam) => { c.font = `${m[1]} 40px ${fam}`; return c.measureText(t).width; };
    return {face:f, ok:w(`${m[2]}, monospace`) !== w('monospace') || w(`${m[2]}, serif`) !== w('serif')}; }); }"""

HERO_JS = r"""async () => { const d = document.querySelector('#dk .hdecor'); if (!d) return {hero:false}; const bg = getComputedStyle(d).backgroundImage; const m = bg && bg.match(/url\("?(data:image[^")]+)"?\)/);
  if (!m) return {hero:false}; const img = new Image(); img.src = m[1]; try { await img.decode(); } catch (e) {} return {hero:true, ok:img.naturalWidth > 0}; }"""


def brand_checks(page, path, errors, warnings):
    """The client's brand on a branded tour: marks, contrast, fonts, the hero image and the objects."""
    rep = page.evaluate("window.__tour.brand()")
    out = {k: rep.get(k) for k in ("name", "slug", "status", "marks", "signs", "placed", "objects", "errors", "warnings")}
    tag = f"Brand {rep.get('name')}"
    shown = """() => [...document.querySelectorAll('.client-mark')].filter(e => { if (e.offsetWidth <= 4 || e.offsetHeight <= 4) return false; for (let x = e; x; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.display === 'none') return false; } return true; }).map(e => e.closest('#dk') ? 'cover' : 'header')"""
    page.evaluate("window.__tour.go(0)"); wait_settled(page); time.sleep(.4)
    vis = page.evaluate(shown)
    plain = next((s["i"] - 1 for s in page.evaluate("window.__tour.slides()") if not s["hero"]), None)
    if plain is not None:
        page.evaluate(f"window.__tour.go({plain})"); wait_settled(page); time.sleep(.6)
        vis = [v for v in vis if v == 'cover'] + [v for v in page.evaluate(shown) if v == 'header']
    for where in ("header", "cover"):
        if where not in vis:
            errors.append(f"{tag}: the client's mark is missing from the {where} (brand-mark).")
    hero = page.evaluate(HERO_JS)
    if hero.get("hero") and not hero.get("ok"):
        warnings.append(f"{tag}: the hero image does not decode (brand-hero).")
    fonts = page.evaluate(FONT_JS, rep.get("faces") or [])
    display = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--font-display').split(',')[0].trim()")
    if display:
        fonts += page.evaluate(FONT_JS, [f"700 40px {display}"])
    for f in fonts:
        if not f["ok"]:
            warnings.append(f"{tag}: the face {f['face']} fell back to a system font (brand-font); check the network or inline the stand-in.")
    out["fonts"] = fonts
    contrast = []
    k = min(1, len(page.evaluate("window.__tour.slides()")) - 1)
    page.evaluate(f"window.__tour.go({k})"); wait_settled(page); time.sleep(.6)
    before = page.evaluate("document.documentElement.dataset.theme || ''")
    for theme in ("light", "dark"):
        page.evaluate(f"document.documentElement.dataset.theme = '{theme}'"); time.sleep(.3)
        for c in page.evaluate(CONTRAST_JS):
            c["theme"] = theme; contrast.append(c)
            if c["ratio"] < c["min"]:
                errors.append(f"{tag}: {c['name']} text is {c['ratio']}:1 in {theme} mode; WCAG AA needs {c['min']}:1 (brand-contrast).")
    page.evaluate(f"(t => {{ if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }})('{before}')")
    out["contrast"] = contrast
    for e in rep.get("errors") or []:
        errors.append(f"{tag}: {e} (brand-objects).")
    for w in rep.get("warnings") or []:
        warnings.append(f"{tag}: {w}.")
    for o in rep.get("objects") or []:
        if o.get("slot") in ("landmark", "yard", "cargo") and not o.get("placed") and not o.get("error"):
            warnings.append(f"{tag}: {o['id']} found no free place for its {o['slot']} slot.")
    size = path.stat().st_size
    if size > DECK_BYTES:
        warnings.append(f"{tag}: the tour is {size / 1e6:.1f} MB (aim for 3 MB or less: smaller images).")
    if rep.get("status") != "approved":
        warnings.append(f"{tag}: the brand book is a draft; release needs it approved (brand.py approve).")
    return out


def wait_settled(page, timeout=8.0):
    end = time.time() + timeout
    while time.time() < end:
        if page.evaluate("window.__tour.settled()"):
            return True
        time.sleep(0.08)
    return False


def sheets(folder, cols=4, rows=4, width=560):
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        return []
    files = sorted(folder.glob("[0-9][0-9].png"))
    out = []
    for start in range(0, len(files), cols * rows):
        part = files[start:start + cols * rows]
        first = Image.open(part[0])
        height = int(first.height * width / first.width)
        sheet = Image.new("RGB", (cols * width + (cols + 1) * 6, rows * height + (rows + 1) * 6), "white")
        for k, file in enumerate(part):
            image = Image.open(file).convert("RGB").resize((width, height))
            x, y = 6 + (k % cols) * (width + 6), 6 + (k // cols) * (height + 6)
            sheet.paste(image, (x, y))
            draw = ImageDraw.Draw(sheet)
            draw.rectangle([x, y, x + 34, y + 20], fill="black")
            draw.text((x + 6, y + 4), file.stem, fill="yellow")
        path = folder / f"sheet_{start // (cols * rows) + 1}.jpg"
        sheet.save(path, quality=80)
        out.append(path)
    return out


def check(path, size, shots):
    from playwright.sync_api import expect, sync_playwright

    errors, warnings, brand = [], [], None
    width, height = size
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(chromium_sandbox=True, args=["--ignore-gpu-blocklist", "--enable-gpu"])
        context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(f"Page error: {error}"))
        page.on("requestfailed", lambda r: errors.append(f"{r.url}: {r.failure}") if r.resource_type == "script" else None)
        try:
            page.goto(path.as_uri(), wait_until="domcontentloaded", timeout=60000)
            expect(page.locator("#dk h2")).to_be_visible(timeout=45000)
            page.wait_for_function("window.__tour && window.__tour.slides().length > 0", timeout=20000)
            canvas = page.locator("#scene canvas[data-engine]")
            expect(canvas).to_be_visible()
            if not canvas.evaluate("""el => { const gl = el.getContext('webgl2') || el.getContext('webgl');
                return gl && !gl.isContextLost() && gl.drawingBufferWidth && gl.drawingBufferHeight; }"""):
                raise ValueError("The tour has no active WebGL drawing buffer.")
            slides = page.evaluate("window.__tour.slides()")
            line = page.evaluate("window.__tour.line()")
            flow = page.evaluate("window.__tour.flow()")
            places = page.locator("#dkPick [data-k]").evaluate_all(
                "bs => bs.map(b => (b.querySelector('small') || {textContent: ''}).textContent.trim())")

            # the line: stations left to right in step order, every step on exactly one station of its actor
            order = [step for s in line for step in s["steps"]]
            if order != sorted(order) or len(set(order)) != len(order):
                errors.append(f"Stations do not follow the flow order: {order}")
            if sorted(order) != list(range(len(flow))):
                errors.append(f"Not every flow step stands on exactly one station: {order} for {len(flow)} steps.")
            if any(len(s["steps"]) > 6 for s in line):
                errors.append("A station holds more than six steps; its inside view cannot show them all.")
            bounds = page.evaluate("window.__tour.bounds()")
            if bounds["x0"] is not None and (bounds["x0"] < -bounds["fence"] or bounds["x1"] > bounds["fence"]):
                errors.append(f"The line runs past the site: {bounds['x0']:.0f} to {bounds['x1']:.0f}, the fence is at ±{bounds['fence']}.")
            xs = [s["x"] for s in line]
            if any(b <= a for a, b in zip(xs, xs[1:])):
                errors.append("A station stands left of the one before it; the crate would travel back.")
            for station in line:
                actors = {flow[i]["actor"] for i in station["steps"]}
                if actors != {station["actor"]} and not station.get("mixed"):
                    errors.append(f"Station {station['name']} mixes actors {sorted(actors)}.")
            main = [s for s in slides if not s["appendix"]]
            seen = [s["step"] for s in main if s["kind"] in ("step-out", "step-in", "cell-out")]
            if any(b < a for a, b in zip(seen, seen[1:])):
                errors.append(f"Step slides go back in the flow: {seen}")
            ins = {s["step"] for s in slides if s["kind"] == "step-in"}
            missing = [i + 1 for i in range(len(flow)) if i not in ins and any(s["kind"] for s in slides)]
            if missing and len(slides) > 12:
                warnings.append(f"No inside view for step(s) {missing}.")
            if page.evaluate("!!(window.__tour.brand && window.__tour.brand())"):
                brand = brand_checks(page, path, errors, warnings)

            # every sign in the world: a text drawn below half its designed size cannot be read
            if page.evaluate("typeof window.__tour.fits === 'function'"):
                for f in page.evaluate("window.__tour.fits()"):
                    # the renderer's own floor: a label of up to four words may shrink to 38 %, a longer text to 55 % before it is cut
                    floor = 0.38 if len(f["t"].split()) <= 4 else 0.5
                    if f["s"] < f["n"] * floor - 0.5 and not f.get("cut"):
                        errors.append(f"In-world text drawn at {f['s']}/{f['n']} px, unreadable: {f['t'][:70]!r}.")

            # every slide: the card, the shot, the pins
            if shots:
                shots.mkdir(parents=True, exist_ok=True)
                for old in shots.glob("[0-9][0-9].png"):
                    old.unlink()
            report, cards_seen = [], []
            for k, slide in enumerate(slides):
                page.evaluate(f"window.__tour.go({k})")
                time.sleep(0.15)
                if not wait_settled(page):
                    warnings.append(f"Slide {k + 1} did not settle within 8 s.")
                time.sleep(0.35)
                text = page.evaluate("window.__tour.text()")
                cards_seen.append(text.get("text", ""))
                view = page.evaluate("window.__tour.view()")
                pins = page.evaluate("""() => { const card = (document.querySelector('#dk .in') || document.querySelector('#dk')).getBoundingClientRect();
                  return [...document.querySelectorAll('#pins .pin')].filter(p => p.style.visibility !== 'hidden' && p.offsetWidth && getComputedStyle(p).display !== 'none').map(p => { const r = p.getBoundingClientRect();
                    return {t: p.textContent.trim(), off: r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight,
                      card: Math.max(0, Math.min(r.right, card.right) - Math.max(r.left, card.left)) * Math.max(0, Math.min(r.bottom, card.bottom) - Math.max(r.top, card.top)) > 40}; }); }""")
                tag = f"Slide {k + 1} ({slide['t'][:48]})"
                if text["notesInCard"]:
                    errors.append(f"{tag}: presenter notes are on the audience card.")
                if text["overflow"] > 4:
                    errors.append(f"{tag}: the card scrolls by {text['overflow']} px at {width}x{height}.")
                if text["words"] > MAX_WORDS and not slide["hero"] and not slide["appendix"]:
                    warnings.append(f"{tag}: {text['words']} words on the card (aim for {MAX_WORDS} or fewer).")
                if len(slide["t"]) > LONG_TITLE:
                    warnings.append(f"{tag}: title of {len(slide['t'])} characters.")
                if view.get("missing"):
                    errors.append(f"{tag}: the camera target {view['missing']} does not exist in this place.")
                if view.get("vis", 1) < 0.7:
                    errors.append(f"{tag}: the subject is only {view['vis']:.0%} visible.")
                if view.get("under", 0) > 0.25:
                    errors.append(f"{tag}: {view['under']:.0%} of the subject sits under the card.")
                if view.get("offscreen"):
                    warnings.append(f"{tag}: the subject is off screen.")
                if view.get("rect"):
                    x0, y0, x1, y1 = view["rect"]; area = max(1.0, (x1 - x0) * (y1 - y0))
                    inside = max(0.0, min(x1, width) - max(x0, 0)) * max(0.0, min(y1, height) - max(y0, 0))
                    if 1 - inside / area > 0.15:
                        errors.append(f"{tag}: {1 - inside / area:.0%} of the subject is cut by the screen edge.")
                for pin in pins:
                    if pin["off"]:
                        warnings.append(f"{tag}: pin '{pin['t']}' is off screen.")
                    elif pin["card"]:
                        warnings.append(f"{tag}: pin '{pin['t']}' sits under the card.")
                report.append({"i": k + 1, "words": text["words"], "overflow": text["overflow"], "vis": view.get("vis"), "under": view.get("under")})
                if shots:
                    page.screenshot(path=str(shots / f"{k + 1:02d}.png"))

            # coverage: every M2 answer of four words or more is shown on a card, in the presenter's source notes or on a 3D sign
            team = page.evaluate("JSON.parse(document.getElementById('team-data').textContent || '{}')")
            norm_ = lambda s: " ".join(re.sub(r"\W+", " ", str(s)).lower().split())
            shown = norm_(" ".join(cards_seen) + " " + " ".join(f"{m['label']} {m['text']}" for s in slides for m in s.get("more") or []) + " " + " ".join(page.evaluate("window.__tour.signs()")))
            skip = re.compile(r"^(templateVersion|submission|source|team\.|claims|.*\.(id|kind|access|status|by|image|where|basis|period|method|claimed|unit)$)")
            def leaves(v, p=""):
                if isinstance(v, dict):
                    for k_, x in v.items(): yield from leaves(x, f"{p}.{k_}" if p else k_)
                elif isinstance(v, list):
                    for i_, x in enumerate(v): yield from leaves(x, f"{p}[{i_}]")
                elif isinstance(v, str) and len(v.split()) >= 4: yield p, v
            unseen = [p for p, v in leaves(team) if not skip.match(p) and " ".join(norm_(v).split()[:6]) not in shown]
            if unseen and page.evaluate("!!(window.__tour.modes && window.__tour.modes().story)"):
                warnings.append(f"The tour opens as the short tour ({len(slides)} slides); {len(unseen)} M2 answers are only in the full tour (?full=1 or M).")
            elif unseen:
                warnings.append(f"{len(unseen)} M2 answer(s) the tour never shows (coverage): {', '.join(unseen[:8])}{' …' if len(unseen) > 8 else ''}")

            # controls
            page.evaluate("window.__tour.go(0)")
            counter = page.locator("#sCount")
            counter.click()
            expect(page.locator("#dkPick")).to_be_visible()
            page.keyboard.press("Escape")
            # the counter numbers the main part (the appendix counts on its own)
            total = sum(1 for s in slides if not s["appendix"]) or len(slides)
            current = min(2, total)
            page.locator("#sNext").click()
            expect(counter).to_have_text(f"{current} / {total}")
            for control in ["#sFree", "#sPlay"]:
                button = page.locator(control)
                button.click()
                expect(button).to_have_attribute("aria-pressed", "true")
                button.click()
                expect(button).to_have_attribute("aria-pressed", "false")
            # a slow machine may let autoplay advance between the two clicks: come back to the slide under test
            page.evaluate(f"window.__tour.go({current - 1})"); wait_settled(page)
            expect(counter).to_have_text(f"{current} / {total}")
            with page.expect_popup(timeout=10000) as popup:
                page.keyboard.press("s")
            presenter = popup.value
            presenter.wait_for_load_state()
            # text_content, not inner_text: a brand's capitals (CSS text-transform) must not count as a different title
            title = (page.locator("#dk h2").text_content() or "").strip()
            if (presenter.locator("#pt").text_content() or "").strip() != title:
                errors.append("The presenter view does not show the current slide.")
            presenter.keyboard.press("ArrowRight")
            current = min(current + 1, total)
            expect(counter).to_have_text(f"{current} / {total}")
            expect(presenter.locator("#pt")).to_have_text(slides[current - 1]["t"])
            presenter.close()
            page.keyboard.press("b")
            if not page.evaluate("!document.querySelector('#blk').hidden"):
                errors.append("B does not black the screen out.")
            page.keyboard.press("b")

            page.set_viewport_size({"width": 390, "height": 844})
            expect(page.locator("#dk h2")).to_be_in_viewport()
            expect(page.locator("#sNext")).to_be_in_viewport(ratio=1)
            page.locator("#sPrev").click()
            expect(counter).to_have_text(f"{max(current - 1, 1)} / {total}")
            if page.evaluate("document.documentElement.scrollWidth > innerWidth"):
                errors.append("The tour overflows the phone viewport.")
            # every slide on the phone: the card fits (or says it scrolls), the subject shows above it
            scrolls = []
            for k, slide in enumerate(slides):
                page.evaluate(f"window.__tour.go({k})")
                time.sleep(0.15)
                wait_settled(page)
                time.sleep(0.25)
                text = page.evaluate("window.__tour.text()")
                view = page.evaluate("window.__tour.view()")
                tag = f"Phone slide {k + 1} ({slide['t'][:48]})"
                if text["overflow"] > 4:
                    scrolls.append(k + 1)
                if view.get("vis", 1) < 0.7:
                    errors.append(f"{tag}: the subject is only {view['vis']:.0%} visible.")
                if view.get("under", 0) > 0.25:
                    errors.append(f"{tag}: {view['under']:.0%} of the subject sits under the card.")
                edge = page.evaluate("(() => { const r = (document.querySelector('#dk .in') || document.querySelector('#dk')).getBoundingClientRect(); return [r.left, r.right]; })()")
                if edge[0] < -1 or edge[1] > 391:
                    errors.append(f"{tag}: the card runs past the screen edge ({edge[0]:.0f} to {edge[1]:.0f} px of 390).")
                if view.get("rect"):
                    x0, y0, x1, y1 = view["rect"]; area = max(1.0, (x1 - x0) * (y1 - y0))
                    inside = max(0.0, min(x1, 390) - max(x0, 0)) * max(0.0, min(y1, 844) - max(y0, 0))
                    if 1 - inside / area > 0.15:
                        errors.append(f"{tag}: {1 - inside / area:.0%} of the subject is cut by the screen edge.")
            if scrolls:
                warnings.append(f"On the phone {len(scrolls)} of {len(slides)} cards scroll (with a hint): slides {scrolls}.")
        finally:
            browser.close()
    return slides, places, errors, warnings, report, brand


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("html", type=Path, help="Built factory tour HTML")
    cli.add_argument("--size", default="1366x768", help="Presentation viewport, default 1366x768")
    cli.add_argument("--shots", type=Path, help="Save a screenshot of every slide and contact sheets here")
    cli.add_argument("--json", type=Path, help="Write the slide list and per-slide measures here")
    args = cli.parse_args()
    path = args.html.resolve()
    if not path.is_file():
        cli.exit(1, f"File not found: {path}\n")
    if args.json and args.json.resolve() == path:
        cli.exit(1, "Choose a browser report path different from the tour HTML.\n")
    digest = None
    slides, places, warnings, report, brand = [], [], [], [], None
    try:
        digest = sha256(path.read_bytes())
        size = tuple(int(x) for x in args.size.lower().split("x"))
        from playwright.sync_api import Error

        try:
            slides, places, errors, warnings, report, brand = check(path, size, args.shots)
        except Error as error:
            raise ValueError(f"Could not check the tour in Chromium: {error}") from error
        if sha256(path.read_bytes()) != digest:
            errors.append("The tour HTML changed during the browser check. Run the check again.")
    except (AssertionError, ImportError, OSError, ValueError) as error:
        errors = [str(error)]
    if args.json:
        args.json.write_text(json.dumps({"candidate_sha256": digest, "slides": slides, "measures": report, "brand": brand,
                                         "errors": errors, "warnings": warnings}, indent=1, ensure_ascii=False),
                             encoding="utf-8")
    if not slides:
        cli.exit(1, "Tour check failed:\n" + "\n".join(f"- {e}" for e in errors) + "\n")
    appendix = False
    for slide, place in zip(slides, places):
        if slide["appendix"] and not appendix:
            print("— Appendix —")
            appendix = True
        print(f"{slide['i']}. {slide['t']}" + (f"  [{place}]" if place else ""))
    if args.shots:
        for sheet in sheets(args.shots):
            print(f"Contact sheet: {sheet}")
    for warning in warnings:
        print(f"Warning: {warning}")
    main_count = sum(1 for s in slides if not s["appendix"])
    print(f"Checked {len(slides)} slides ({main_count} main, {len(slides) - main_count} appendix) at {size[0]}x{size[1]} and phone width.")
    if brand:
        print(f"Brand {brand['name']} ({brand['status']}): mark on {brand['signs']} signs, objects placed {brand['placed']}, "
              f"lowest contrast {min((c['ratio'] for c in brand['contrast']), default=0)}:1.")
    if errors:
        cli.exit(1, "Tour check failed:\n" + "\n".join(f"- {e}" for e in errors) + "\n")


if __name__ == "__main__":
    main()
