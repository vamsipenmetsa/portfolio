"""Client brand books for the factory tour: check one against the standard, print its theme, render its brand board,
approve it, or start a new one.

  brand.py init brands/<slug> --name "Client" [--account "M2 account"] [--domain example.com]
  brand.py check brands/<slug> [--team team.json]
  brand.py theme brands/<slug>
  brand.py board brands/<slug> --preview branded-preview.html [--pdf]
  brand.py approve brands/<slug>

The standard is in references/brand.md. Every value carries `from` (source ids) and `basis`
(official, observed, derived or inferred); the check enforces provenance, privacy, contrast, the deck's fixed meanings,
fonts, images and completeness.
"""

import argparse
import datetime as dt
import html as H
import json
import re
import sys
from pathlib import Path

import brand_theme as bt

BASIS = {"official", "observed", "derived", "inferred"}
KINDS = {"site", "css", "logo", "brandbook", "image", "press", "report", "wiki", "aggregator", "user", "page", "font"}
SLOTS = {"item", "landmark", "yard", "cargo"}
FLAGS = {"ai-generated", "stock", "unofficial"}
ASSET_BUDGET = 2_500_000
IMAGE_BYTES, IMAGE_EDGE = 350_000, 1600
TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "factory-tour.html"


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def ids_of(node):
    f = node.get("from") if isinstance(node, dict) else None
    return [f] if isinstance(f, str) else [x for x in f or [] if isinstance(x, str)]


def public_names(team, client=None):
    """The client's public names: the account, its initials (London Stock Exchange Group -> LSEG) and the brand book's names."""
    t = (team or {}).get("team") or {}
    c = client or {}
    names = {t.get("account"), c.get("name"), c.get("slug"), *(c.get("accounts") or [])}
    for n in list(names):
        caps = [w[0] for w in str(n or "").split() if w[:1].isalpha() and w[:1].isupper()]
        if len(caps) >= 2:
            names.add("".join(caps))
    return {str(n).strip().lower() for n in names if n and str(n).strip()}


def sensitive(team, client=None):
    """Strings from the team's M2 data that must never appear in a web query. The client's public name is not one of them."""
    t = (team or {}).get("team") or {}
    words = {t.get("name"), t.get("code"), t.get("coach")}
    for p in t.get("people") or []:
        if isinstance(p, dict) and p.get("name"):
            words.add(p["name"])
            words.update(w for w in str(p["name"]).split() if len(w) >= 4)
    for c in re.split(r"[,;]", str(t.get("champion") or "")):
        words.add(c.strip())
    for part in re.split(r"[-\s]", str(t.get("code") or "")):
        if len(part) >= 3:
            words.add(part)
    brand_words = public_names(team, client)
    return {w for w in words if w and len(str(w).strip()) >= 3 and str(w).strip().lower() not in brand_words}


def check(pack, team=None):
    """Problems as [{level: error|warning|note, text}] for one brand book."""
    pack, out = Path(pack), []
    err = lambda t: out.append({"level": "error", "text": t})
    warn = lambda t: out.append({"level": "warning", "text": t})
    note = lambda t: out.append({"level": "note", "text": t})
    try:
        brand = load(pack / "brand.json")
    except (OSError, ValueError) as e:
        return [{"level": "error", "text": f"brand.json: {e}"}]
    src_doc = {}
    try:
        src_doc = load(pack / "sources.json")
    except OSError:
        err("sources.json is missing: list every source and web query.")
    except ValueError as e:
        err(f"sources.json: {e}")
    sources = {s.get("id"): s for s in src_doc.get("sources") or [] if isinstance(s, dict)}
    for sid, s in sources.items():
        if s.get("kind") not in KINDS:
            err(f"Source {sid}: kind must be one of {', '.join(sorted(KINDS))}.")
        if not (s.get("url") or s.get("file")):
            err(f"Source {sid}: needs a url or a file.")
    evidence = ""
    if (pack / "evidence.json").is_file():
        raw = (pack / "evidence.json").read_text(encoding="utf-8")
        evidence = raw.lower()
        # sources the collector found from a listed one (its stylesheets, og:image, logo images) count as known
        for child in json.loads(raw).get("sources") or []:
            parent = sources.get(child.get("parent"))
            if child.get("id") and child["id"] not in sources and parent and child.get("status") != "failed":
                sources[child["id"]] = {**child, "kind": child.get("kind") if child.get("kind") in KINDS else parent.get("kind")}
    else:
        warn("evidence.json is missing: run brand_collect.py so official and observed values can be verified.")

    # structure
    if brand.get("version") != 1:
        err("version must be 1.")
    c = brand.get("client") or {}
    for k in ("name", "slug"):
        if not isinstance(c.get(k), str) or not c[k].strip():
            err(f"client.{k} is required.")
    if c.get("slug") and c["slug"] != pack.name:
        warn(f"client.slug '{c.get('slug')}' differs from the folder name '{pack.name}'.")
    if c.get("status") not in ("draft", "approved"):
        err("client.status must be draft or approved.")
    if not c.get("accounts"):
        warn("client.accounts is empty: list the M2 team.account values this brand covers.")

    # provenance: every value node has from + basis; official/observed cite real sources; inferred says why
    def prov(path, node, hexes=()):
        if not isinstance(node, dict):
            return err(f"{path} must be an object with from and basis.")
        b = node.get("basis")
        if b not in BASIS:
            return err(f"{path}: basis must be one of official, observed, derived, inferred.")
        ids = ids_of(node)
        if b in ("official", "observed"):
            if not ids:
                return err(f"{path}: an {b} value needs `from` source ids.")
            missing = [i for i in ids if i not in sources]
            if missing:
                err(f"{path}: unknown source ids {', '.join(missing)}.")
            kinds = {sources[i].get("kind") for i in ids if i in sources}
            if b == "official" and kinds and kinds <= {"aggregator"}:
                err(f"{path}: aggregators corroborate but are never official on their own.")
            if evidence:
                for h in hexes:
                    if h and h.lower() not in evidence:
                        err(f"{path}: {h} is {b} but does not appear in evidence.json.")
        if b == "inferred" and not node.get("why"):
            err(f"{path}: an inferred value needs a one-line why.")

    prov("client", c)
    col = brand.get("color") or {}
    def hexes_of(node, keys=("hex",)):
        return [node.get(k) for k in keys if isinstance(node, dict) and node.get(k)]
    for path, node, keys in [("color.primary", col.get("primary"), ("hex",)),
                             ("color.neutrals", col.get("neutrals"), ("ink", "paper", "panel", "line"))]:
        if not node:
            err(f"{path} is required.")
            continue
        for h in hexes_of(node, keys):
            try:
                bt.rgb(h)
            except ValueError as e:
                err(f"{path}: {e}")
        prov(path, node, hexes_of(node, keys))
    for group in ("secondary", "accents"):
        for i, node in enumerate(col.get(group) or []):
            prov(f"color.{group}[{i}]", node, hexes_of(node))
    if col.get("dark"):
        prov("color.dark", col["dark"], hexes_of(col["dark"], ("paper", "panel", "ink", "line")))

    logo = brand.get("logo") or {}
    files = [(k, logo[k]) for k in ("primary", "mono", "symbol") if isinstance(logo.get(k), dict) and logo[k].get("file")]
    if not files:
        err("logo needs a primary (or mono) SVG file.")
    for k, node in files:
        prov(f"logo.{k}", node)
        p = pack / node["file"]
        if not p.is_file():
            err(f"logo.{k}: {node['file']} not found.")
            continue
        if p.suffix.lower() != ".svg":
            warn(f"logo.{k}: {p.name} is not an SVG; vector logos stay sharp on signs and the lockup.")
            continue
        try:
            svg = bt.svg_text(p)
            a = bt.svg_aspect(svg)
            if k != "primary" and (a > 3.2 or a < .45) and not logo.get("symbol"):
                warn(f"logo.{k} is {a:.1f}:1; add a compact logo.symbol for marks of 24 px and less.")
        except ValueError as e:
            err(f"logo.{k}: {e}")

    T = brand.get("type") or {}
    for role in ("display", "text"):
        spec = T.get(role)
        if not spec:
            (err if role == "text" else warn)(f"type.{role} is {'required' if role == 'text' else 'missing; text face is used'}.")
            continue
        prov(f"type.{role}", spec)
        if not spec.get("use"):
            err(f"type.{role}.use: name the face the deck uses (the official one if open, else a free stand-in).")
        if spec.get("license") == "proprietary":
            if str(spec.get("use", "")).strip("'\" ").lower() == str(spec.get("family", "")).lower():
                err(f"type.{role}: {spec.get('family')} is proprietary; use a free stand-in and say why.")
            if not spec.get("why"):
                warn(f"type.{role}: say why the stand-in fits.")
        for f in spec.get("files") or []:
            fp = pack / f.get("file", "")
            if not fp.is_file():
                err(f"type.{role}: font file {f.get('file')} not found.")
            elif fp.suffix.lower() != ".woff2":
                err(f"type.{role}: {fp.name} must be woff2.")
            if spec.get("license") == "proprietary" and str(f.get("family", "")).lower() == str(spec.get("family", "")).lower():
                err(f"type.{role}: never embed the proprietary {spec.get('family')} font file.")

    for key in ("shape", "motif", "style", "world"):
        if brand.get(key):
            prov(key, brand[key])

    im = brand.get("imagery") or {}
    images = [("imagery.hero", n) for n in im.get("hero") or []] + [("imagery.gallery", n) for n in im.get("gallery") or []]
    if not im.get("hero"):
        note("No hero image: the hero cards show the logo and motif on the brand's dark.")
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for path, node in images:
        prov(path, node)
        p = pack / str(node.get("file", ""))
        if not p.is_file():
            err(f"{path}: {node.get('file')} not found.")
            continue
        if not node.get("credit"):
            err(f"{path}: every image needs a credit.")
        bad = set(node.get("flags") or []) - FLAGS
        if bad:
            err(f"{path}: unknown flags {', '.join(sorted(bad))}.")
        if node.get("flags"):
            note(f"{path} ({p.name}) is flagged {', '.join(node['flags'])}.")
        if p.stat().st_size > IMAGE_BYTES:
            err(f"{path}: {p.name} is {p.stat().st_size // 1000} KB (limit {IMAGE_BYTES // 1000} KB).")
        if Image:
            with Image.open(p) as img:
                if max(img.size) > IMAGE_EDGE:
                    err(f"{path}: {p.name} is {max(img.size)} px on its long edge (limit {IMAGE_EDGE}).")

    objects = brand.get("objects") or []
    if not objects:
        err("objects: name at least one signature object (what the client makes or is known for).")
    code = (pack / "objects.js").read_text(encoding="utf-8") if (pack / "objects.js").is_file() else ""
    items = [o for o in objects if "item" in (o.get("slots") or [])]
    if len(items) > 1:
        err("objects: only one object can carry the work item (slot item).")
    for i, o in enumerate(objects):
        path = f"objects[{i}]"
        if not o.get("id"):
            err(f"{path}: id is required.")
        prov(path, o)
        bad = set(o.get("slots") or []) - SLOTS
        if not o.get("slots") or bad:
            err(f"{path}: slots must be some of {', '.join(sorted(SLOTS))}.")
        b = str(o.get("builder") or "")
        if b.startswith("objects.js:") and f"defObject('{b[11:]}'" not in code and f'defObject("{b[11:]}"' not in code:
            err(f"{path}: objects.js has no defObject('{b[11:]}').")
    if re.search(r"fillText|getContext|document\.|window\.|fetch\(|import\(", code):
        err("objects.js may only use the api: no text, canvas, DOM, network or imports (props never carry facts).")

    for k in ("gaps",):
        if not isinstance(brand.get(k), list):
            err(f"{k} must be a list (empty when nothing is missing).")

    # privacy: web queries name only the brand
    if team is not None:
        words = sensitive(team, brand.get("client") if isinstance(brand, dict) else None)
        for q in src_doc.get("queries") or []:
            hit = [w for w in words if re.search(rf"(?<!\w){re.escape(str(w))}(?!\w)", str(q), re.I)]
            if hit:
                err(f"Query “{q}” contains team data ({', '.join(sorted(hit))}). Search with the public brand name only.")
            elif re.search(r"\d{4,}", re.sub(r"\b(19|20)\d\d\b", "", str(q))):
                warn(f"Query “{q}” contains a long number; make sure it is not team data.")
    if not src_doc.get("queries"):
        warn("sources.json lists no queries: record every web search.")

    # the theme: contrast and the deck's meanings
    try:
        P = bt.palette(brand)
        pairs = [("ink on paper", P["ink"], P["paper"], 4.5), ("muted text on paper", P["mute"], P["paper"], 4.5),
                 ("accent text on paper", P["soft"], P["paper"], 4.5), ("text on the action colour", P["actionOn"], P["action"], 4.5),
                 ("text on dark", P["darkInk"], P["darkPanel"], 4.5), ("muted text on dark", P["muteDark"], P["darkPanel"], 4.5),
                 ("sign text", P["signText"], P["sign"], 4.5)]
        for name, a, b, r in pairs:
            if bt.contrast(a, b) < r:
                err(f"Contrast: {name} is {bt.contrast(a, b):.1f}:1 ({a} on {b}); WCAG AA needs {r}:1.")
        for h, role, d in bt.collisions([P["primary"]] + [bt._hex(x) for x in (col.get("secondary") or []) + (col.get("accents") or []) if bt._hex(x)]):
            warn(f"{h} is ΔE {d} from the deck's {role}; it stays on the logo, hero and livery only.")
        if P["action"] != P["primary"]:
            note(f"The action colour is ink ({P['action']}): the primary {P['primary']} does not read as a button or clashes with a meaning.")
    except (KeyError, ValueError, TypeError) as e:
        err(f"The theme cannot be computed: {e}")
    if c.get("status") == "draft":
        note("Draft: show the brand board and approve it before release.")
    return out


def cmd_check(args):
    team = load(args.team) if args.team else None
    problems = check(args.pack, team)
    for p in problems:
        print(f"{p['level'].capitalize()}: {p['text']}")
    errors = sum(p["level"] == "error" for p in problems)
    print(f"{args.pack}: {errors} error(s), {sum(p['level'] == 'warning' for p in problems)} warning(s).")
    return 1 if errors else 0


def cmd_theme(args):
    sys.path.insert(0, str(Path(__file__).parent))
    import build
    payload, css, report = bt.theme(args.pack, build.renderer())
    short = json.loads(json.dumps(payload))
    for k in ("mark", "lockup"):
        if short["logo"].get(k):
            short["logo"][k] = f"<svg … {len(short['logo'][k])} chars>"
    if short.get("code"):
        short["code"] = f"<objects.js, {len(short['code'])} chars>"
    print(json.dumps({"theme": short, "css_chars": len(css), "report": report}, indent=1, ensure_ascii=False))
    return 0


def cmd_approve(args):
    p = Path(args.pack) / "brand.json"
    brand = load(p)
    errors = [x for x in check(args.pack) if x["level"] == "error"]
    if errors:
        print("Fix the brand book before approving it:\n" + "\n".join(f"- {e['text']}" for e in errors))
        return 1
    brand["client"]["status"] = "approved"
    brand["client"]["approved"] = dt.date.today().isoformat()
    p.write_text(json.dumps(brand, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Approved {brand['client']['name']} ({p}). Rebuild the candidate so it embeds the approved brand.")
    return 0


def cmd_init(args):
    pack = Path(args.pack)
    if (pack / "brand.json").exists():
        print(f"{pack}/brand.json exists; edit it instead.")
        return 1
    (pack / "assets").mkdir(parents=True, exist_ok=True)
    today = dt.date.today().isoformat()
    example = Path(__file__).resolve().parents[1] / "examples" / "northwind-brand" / "brand.json"
    brand = load(example)
    brand["client"].update({"name": args.name, "slug": pack.name, "accounts": [args.account or args.name], "domain": args.domain or "",
                            "industry": "", "makes": "", "status": "draft", "researched": today, "approved": None, "from": [], "basis": "official"})
    (pack / "brand.json").write_text(json.dumps(brand, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    (pack / "sources.json").write_text(json.dumps({"brand": args.name, "researched": today, "queries": [], "sources": []}, indent=1) + "\n", encoding="utf-8")
    print(f"Started {pack}: brand.json copies the Northwind example as a template. Replace every value from evidence.")
    return 0


# ---------- the brand board ----------

BOARD_SHOTS = [("cover", "The cover", 0), ("factory", "The factory", 1)]


def shoot(preview, out_dir):
    """Screenshots of the branded preview: cover, factory, a station outside and inside, the dock, the end, dark mode,
    phone, and the object gallery. Returns {name: file}."""
    from playwright.sync_api import sync_playwright
    out_dir.mkdir(parents=True, exist_ok=True)
    shots = {}
    url = Path(preview).resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--ignore-gpu-blocklist", "--enable-gpu"])
        try:
            for theme_name in ("light", "dark"):
                ctx = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce", color_scheme=theme_name)
                page = ctx.new_page()
                page.goto(url, wait_until="domcontentloaded", timeout=60000)
                page.wait_for_function("window.__tour && window.__tour.slides().length > 0", timeout=45000)
                slides = page.evaluate("window.__tour.slides()")
                pick = {"cover": 0, "factory": 1}
                outs = [i for i, s in enumerate(slides) if s["kind"] == "step-out"]
                ins = [i for i, s in enumerate(slides) if s["kind"] == "step-in"]
                if outs:
                    pick["station"] = outs[0]
                if ins:
                    pick["inside"] = ins[0]
                ship = [i for i, s in enumerate(slides) if "business value" in s["t"].lower() or "shipping" in s["t"].lower()]
                if ship:
                    pick["dock"] = ship[0]
                ends = [i for i, s in enumerate(slides) if s.get("hero") == "end"]
                if ends:
                    pick["end"] = ends[0]
                names = pick if theme_name == "light" else {"cover": 0, "factory": 1, **({"inside": pick["inside"]} if "inside" in pick else {})}
                for name, k in names.items():
                    page.evaluate(f"window.__tour.go({k})")
                    page.wait_for_timeout(2600)
                    f = out_dir / f"{name}-{theme_name}.png"
                    page.screenshot(path=str(f))
                    shots[f"{name}-{theme_name}"] = f
                if theme_name == "light":
                    page.set_viewport_size({"width": 390, "height": 844})
                    page.evaluate("window.__tour.go(0)")
                    page.wait_for_timeout(1500)
                    f = out_dir / "phone-light.png"
                    page.screenshot(path=str(f))
                    shots["phone-light"] = f
                    report = page.evaluate("window.__tour.brand ? window.__tour.brand() : null")
                    (out_dir / "runtime.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
                ctx.close()
            ctx = browser.new_context(viewport={"width": 1366, "height": 768}, reduced_motion="reduce")
            page = ctx.new_page()
            page.goto(url + "?gallery", wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(5000)
            f = out_dir / "gallery.png"
            page.screenshot(path=str(f))
            shots["gallery"] = f
            ctx.close()
        finally:
            browser.close()
    return shots


def esc(s):
    return H.escape(str(s if s is not None else ""))


def board_html(pack, brand, sources, shots, problems, runtime):
    P = bt.palette(brand)
    c = brand["client"]
    src = {s.get("id"): s for s in sources.get("sources") or []}
    rel = lambda f: f.relative_to(pack).as_posix() if isinstance(f, Path) else f
    def cite(node):
        if not isinstance(node, dict):
            return ""
        ids = ids_of(node)
        links = " ".join(f'<a href="{esc(src[i].get("url") or src[i].get("file"))}">{esc(i)}</a>' if i in src else esc(i) for i in ids)
        why = f' — {esc(node["why"])}' if node.get("why") else ""
        return f'<span class="cite">{esc(node.get("basis", "?"))}{" · " + links if links else ""}{why}</span>'
    def sw(name, h, node=None):
        return (f'<figure class="sw"><i style="background:{esc(h)}"></i><figcaption><b>{esc(name)}</b><code>{esc(h)}</code>'
                f'{cite(node) if node else ""}</figcaption></figure>')
    col = brand.get("color") or {}
    ne = col.get("neutrals") or {}
    swatches = [sw("Primary · " + str((col.get("primary") or {}).get("name", "")), (col.get("primary") or {}).get("hex"), col.get("primary"))]
    swatches += [sw(f"Secondary · {x.get('name', '')}", x.get("hex"), x) for x in col.get("secondary") or []]
    swatches += [sw(f"Accent · {x.get('name', '')}", x.get("hex"), x) for x in col.get("accents") or []]
    swatches += [sw(k.capitalize(), ne.get(k), ne if k == "ink" else None) for k in ("ink", "paper", "panel", "line") if ne.get(k)]
    derived = [("Action (buttons, active step)", P["action"]), ("Accent text", P["soft"]), ("Muted text", P["mute"]), ("Sign", P["sign"]),
               ("Sign text", P["signText"]), ("Dark paper", P["darkPaper"]), ("Dark panel", P["darkPanel"]), ("Hero", P["hero"])]
    col_all = [h for h in [P["primary"]] + [bt._hex(x) for x in (brand.get("color") or {}).get("secondary") or []] + [bt._hex(x) for x in (brand.get("color") or {}).get("accents") or []] if h]
    roles = [(name, h, *min((bt.delta_e(h, x), x) for x in col_all)) for name, h in bt.ROLES.items()]
    T = brand.get("type") or {}
    logo = brand.get("logo") or {}
    lfile = (logo.get("primary") or logo.get("mono") or {}).get("file")
    mfile = (logo.get("symbol") or logo.get("mono") or logo.get("primary") or {}).get("file")
    im = brand.get("imagery") or {}
    shot = lambda k, cap: f'<figure class="shot"><img src="{esc(rel(shots[k]))}" alt="{esc(cap)}"><figcaption>{esc(cap)}</figcaption></figure>' if k in shots else ""
    probs = "".join(f'<li class="{p["level"]}"><b>{esc(p["level"])}</b> {esc(p["text"])}</li>' for p in problems) or "<li>No problems.</li>"
    objs = "".join(f'<tr><td><b>{esc(o.get("name") or o.get("id"))}</b><br><code>{esc(o.get("builder") or o.get("id"))}</code></td><td>{esc(", ".join(o.get("slots") or []))}</td>'
                   f'<td>{esc(o.get("why", ""))}</td><td>{cite(o)}</td></tr>' for o in brand.get("objects") or [])
    rt = runtime or {}
    rtl = "".join(f'<li><code>{esc(o.get("id"))}</code> · {esc(o.get("slot"))} · {"placed" if o.get("placed") else "not placed"} · {int(o.get("tris") or 0)} triangles'
                  f'{" · " + esc(o["error"]) if o.get("error") else ""}</li>' for o in rt.get("objects") or [])
    srows = "".join(f'<tr><td><code>{esc(s.get("id"))}</code></td><td>{esc(s.get("kind"))}</td><td><a href="{esc(s.get("url") or s.get("file"))}">{esc(s.get("title") or s.get("url") or s.get("file"))}</a></td>'
                    f'<td>{esc(s.get("why", ""))}</td><td>{esc(s.get("status", ""))}</td><td>{esc(s.get("accessed", ""))}</td></tr>' for s in sources.get("sources") or [])
    gaps = "".join(f'<li><b>{esc(g.get("what"))}</b> → {esc(g.get("fallback"))}</li>' for g in brand.get("gaps") or []) or "<li>None.</li>"
    queries = "".join(f"<li><code>{esc(q)}</code></li>" for q in sources.get("queries") or [])
    status = c.get("status", "draft")
    face = lambda spec: f'<div class="spec"><p style="font-family:{esc((spec or {}).get("use", "inherit"))};font-weight:{esc((spec or {}).get("weight", 700))}">Aa Bb 0123 — {esc(c["name"])}</p><small>{esc((spec or {}).get("family", ""))} → uses <b>{esc((spec or {}).get("use", ""))}</b> ({esc((spec or {}).get("license", ""))}){" · " + esc(spec.get("why")) if (spec or {}).get("why") else ""}</small>{cite(spec)}</div>'
    imports = [s.get("google") for s in T.values() if isinstance(s, dict) and s.get("google")]
    font_link = (f'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{"&".join("family=" + esc(g).replace(" ", "+") for g in imports)}&display=swap">' if imports else "")
    hero = (im.get("hero") or [{}])[0]
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(c['name'])} brand book</title>{font_link}
<style>
:root{{--ink:{P['ink']};--paper:{P['paper']};--panel:{P['panel']};--line:{P['line']};--act:{P['action']};--hero:{P['hero']};color-scheme:light}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--panel);color:var(--ink);font:15px/1.5 Inter,system-ui,sans-serif}}
main{{max-width:1180px;margin:0 auto;padding:24px 16px 64px}}section{{background:var(--paper);border:1px solid var(--line);margin:0 0 18px;padding:24px;page-break-inside:avoid}}
h1{{margin:0;font-size:40px;letter-spacing:-.02em}}h2{{margin:0 0 14px;font-size:13px;letter-spacing:.14em;text-transform:uppercase}}
.cover{{background:var(--hero);color:#fff;display:grid;grid-template-columns:1.1fr 1fr;gap:24px;align-items:center;min-height:300px}}
.cover img.hero{{width:100%;max-height:320px;object-fit:cover}}.cover .logo{{height:56px;filter:brightness(0) invert(1)}}
.badge{{display:inline-block;padding:3px 10px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;background:{'#12a58c' if status == 'approved' else '#e8a93a'};color:#fff}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}}.sw{{margin:0}}.sw i{{display:block;height:70px;border:1px solid var(--line)}}
.sw figcaption{{display:grid;font-size:13px;margin-top:6px}}code{{font:12px ui-monospace,Menlo,monospace}}.cite{{display:block;font-size:12px;color:#5f6369}}
.logos{{display:flex;gap:16px;flex-wrap:wrap}}.logos div{{display:grid;place-items:center;width:260px;height:150px;border:1px solid var(--line)}}.logos img{{max-width:70%;max-height:60%}}
.logos .dk{{background:var(--hero)}}.logos .dk img{{filter:brightness(0) invert(1)}}.spec p{{font-size:34px;margin:0 0 4px}}.spec{{margin:0 0 16px}}
table{{width:100%;border-collapse:collapse;font-size:13px}}td,th{{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}}
.shots{{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:12px}}.shot{{margin:0}}.shot img{{width:100%;display:block;border:1px solid var(--line)}}.shot figcaption{{font-size:12px}}
.probs li.error{{color:#cf2a4f}}.probs li.warning{{color:#a26a00}}a{{color:inherit}}
@media(max-width:700px){{.cover{{grid-template-columns:1fr}}}}@media print{{body{{background:#fff}}section{{border:0}}}}
</style></head><body><main>
<section class="cover"><div><img class="logo" src="{esc(lfile or '')}" alt="{esc(c['name'])} logo"><h1>{esc(c['name'])} · brand book</h1>
<p>{esc(c.get('makes', ''))}</p><p><span class="badge">{esc(status)}</span> Researched {esc(c.get('researched', ''))}{' · approved ' + esc(c.get('approved')) if c.get('approved') else ''} · {esc(c.get('domain', ''))}</p></div>
{f'<img class="hero" src="{esc(hero.get("file"))}" alt="{esc(hero.get("alt", ""))}" style="object-position:{esc(hero.get("focus", "50% 50%"))}">' if hero.get('file') else ''}</section>
<section><h2>Marks</h2><div class="logos"><div><img src="{esc(lfile or '')}" alt="logo on paper"></div><div class="dk"><img src="{esc(lfile or '')}" alt="logo on dark"></div>{f'<div><img src="{esc(mfile)}" alt="compact mark"></div>' if mfile and mfile != lfile else ''}</div>{cite(logo.get('primary') or logo.get('mono'))}
<p>Clear space {esc(logo.get('clearSpace', '—'))} × height · minimum {esc(logo.get('minPx', '—'))} px · on signs, the truck and the card corner the mono mark is used.</p></section>
<section><h2>Colour</h2><div class="grid">{''.join(swatches)}</div><p>{esc(col.get('proportion', ''))}</p>
<h2 style="margin-top:20px">Derived for the deck</h2><div class="grid">{''.join(sw(n, h) for n, h in derived)}</div>
<h2 style="margin-top:20px">The deck's fixed meanings</h2><table><tr><th>Meaning</th><th>Colour</th><th>Closest brand colour</th><th>ΔE</th></tr>{''.join(f'<tr><td>{esc(n)}</td><td><code>{h}</code></td><td><code>{b}</code></td><td>{d:.0f}{" — too close: kept to the logo, hero and livery" if d < bt.ROLE_DE else ""}</td></tr>' for n, h, d, b in roles)}</table></section>
<section><h2>Type</h2>{face(T.get('display'))}{face(T.get('text'))}<p>Labels: {esc((T.get('labels') or {}).get('case', 'as written'))} · tracking {esc((T.get('labels') or {}).get('tracking', '—'))}</p></section>
<section><h2>Shape, motif and style</h2><p>Radius {esc((brand.get('shape') or {}).get('radius', '—'))} px · rules {esc((brand.get('shape') or {}).get('rules', '—'))} · motif {esc((brand.get('motif') or {}).get('name') or (brand.get('motif') or {}).get('kind', '—'))} · personality {esc(', '.join((brand.get('style') or {}).get('personality') or []))}</p>{cite(brand.get('motif'))}{cite(brand.get('style'))}</section>
<section><h2>Imagery</h2><p>{esc(im.get('style', ''))} · treatment {esc(im.get('treatment', 'full'))}</p><div class="shots">{''.join(f'<figure class="shot"><img src="{esc(n.get("file"))}" alt="{esc(n.get("alt", ""))}"><figcaption>{esc(n.get("credit", ""))}{" · " + esc(", ".join(n["flags"])) if n.get("flags") else ""}</figcaption></figure>' for n in (im.get('hero') or []) + (im.get('gallery') or []))}</div></section>
<section><h2>Objects and world</h2><table><tr><th>Object</th><th>Slots</th><th>Why</th><th>Source</th></tr>{objs}</table><p>World: {esc((brand.get('world') or {}).get('preset', '—'))}</p><ul>{rtl}</ul>{shot('gallery', 'Object gallery (?gallery)')}</section>
<section><h2>The tour in this brand</h2><div class="shots">{''.join(shot(k, k.replace('-', ' · ')) for k in shots if k != 'gallery')}</div></section>
<section><h2>Sources, queries and gaps</h2><table><tr><th>Id</th><th>Kind</th><th>Source</th><th>Why</th><th>Status</th><th>Accessed</th></tr>{srows}</table>
<h2 style="margin-top:20px">Web queries (brand name only)</h2><ul>{queries}</ul><h2>Gaps and fallbacks</h2><ul>{gaps}</ul><h2>Check</h2><ul class="probs">{probs}</ul></section>
</main></body></html>
"""


def cmd_board(args):
    pack = Path(args.pack)
    brand, sources = load(pack / "brand.json"), (load(pack / "sources.json") if (pack / "sources.json").is_file() else {})
    shots = shoot(args.preview, pack / "preview") if args.preview else {}
    runtime = load(pack / "preview" / "runtime.json") if (pack / "preview" / "runtime.json").is_file() else None
    team = load(args.team) if args.team else None
    out = pack / "brandbook.html"
    out.write_text(board_html(pack, brand, sources, shots, check(pack, team), runtime), encoding="utf-8")
    print(out)
    if args.pdf:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            page = b.new_page()
            page.goto(out.resolve().as_uri(), wait_until="networkidle")
            page.pdf(path=str(pack / "brandbook.pdf"), format="A4", print_background=True, margin={"top": "12mm", "bottom": "12mm", "left": "10mm", "right": "10mm"})
            b.close()
        print(pack / "brandbook.pdf")
    if runtime and runtime.get("errors"):
        print("Runtime errors:\n" + "\n".join(f"- {e}" for e in runtime["errors"]))
        return 1
    return 0


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = cli.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("init"); a.add_argument("pack", type=Path); a.add_argument("--name", required=True); a.add_argument("--account"); a.add_argument("--domain")
    a = sub.add_parser("check"); a.add_argument("pack", type=Path); a.add_argument("--team", type=Path, help="team.json, to check that no query carries team data")
    a = sub.add_parser("theme"); a.add_argument("pack", type=Path)
    a = sub.add_parser("board"); a.add_argument("pack", type=Path); a.add_argument("--preview", type=Path, help="A tour built with --brand from this pack"); a.add_argument("--team", type=Path); a.add_argument("--pdf", action="store_true")
    a = sub.add_parser("approve"); a.add_argument("pack", type=Path)
    args = cli.parse_args()
    try:
        code = {"init": cmd_init, "check": cmd_check, "theme": cmd_theme, "board": cmd_board, "approve": cmd_approve}[args.cmd](args)
    except (OSError, ValueError, KeyError) as e:
        cli.exit(1, f"Error: {e}\n")
    sys.exit(code)


if __name__ == "__main__":
    main()
