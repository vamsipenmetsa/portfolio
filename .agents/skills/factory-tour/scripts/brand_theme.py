"""Turn a client brand book (brands/<slug>/brand.json) into the tour's theme: CSS, a 3D colour remap, canvas colours,
fonts, the logo and images. Deterministic: the same brand and renderer always give the same theme.

The deck's meanings never change: blue = AI, warm = people, steel = systems, orange = focus and the work item,
green/amber/red = status. The brand takes surfaces, type, shape, marks, motifs, imagery and objects.
"""

import base64
import json
import math
import re
from pathlib import Path

# ---------- colour maths: sRGB, OKLab/OKLCH, CIELAB (D65), WCAG contrast ----------

HEX = re.compile(r"#[0-9a-fA-F]{6}")


def rgb(hex_):
    if not isinstance(hex_, str) or not re.fullmatch(r"#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}", hex_.strip()):
        raise ValueError(f"Not a hex colour: {hex_!r}")
    h = hex_.strip()[1:]
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def to_hex(c):
    return "#" + "".join(f"{round(max(0.0, min(1.0, v)) * 255):02x}" for v in c)


def lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def gam(v):
    return 12.92 * v if v <= 0.0031308 else 1.055 * max(v, 0) ** (1 / 2.4) - 0.055


def oklab(hex_):
    r, g, b = (lin(v) for v in rgb(hex_))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def from_oklab(L, a, b):
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return to_hex(gam(v) for v in (r, g, bb))


def oklch(hex_):
    L, a, b = oklab(hex_)
    return L, math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360


def from_oklch(L, C, h):
    # reduce chroma until the colour fits sRGB
    for _ in range(40):
        a, b = C * math.cos(math.radians(h)), C * math.sin(math.radians(h))
        l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s_ = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
        rgb_ = (4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
                -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
                -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_)
        if all(-1e-4 <= v <= 1.0001 for v in rgb_):
            return to_hex(gam(v) for v in rgb_)
        C *= 0.9
    return from_oklab(L, 0, 0)


def lab(hex_):
    r, g, b = (lin(v) for v in rgb(hex_))
    x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
    y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b)
    z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116
    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


def delta_e(a, b):
    """CIE76 ΔE, the old kit's proven threshold scale (25 = clearly a different colour)."""
    return math.dist(lab(a), lab(b))


def luminance(hex_):
    r, g, b = (lin(v) for v in rgb(hex_))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def mix(a, b, t):
    """t = 0 gives a, 1 gives b; mixed in OKLab."""
    A, B = oklab(a), oklab(b)
    return from_oklab(*(x + (y - x) * t for x, y in zip(A, B)))


def readable(color, bg, ratio=4.5):
    """The colour, moved in lightness (hue kept) until it reaches the ratio on bg."""
    if contrast(color, bg) >= ratio:
        return color
    L, C, h = oklch(color)
    step = -0.02 if luminance(bg) > 0.18 else 0.02
    for _ in range(60):
        L = max(0.0, min(1.0, L + step))
        c = from_oklch(L, C, h)
        if contrast(c, bg) >= ratio:
            return c
    return "#000000" if luminance(bg) > 0.18 else "#ffffff"


def on(bg):
    """Black or white text, whichever reads better on bg."""
    return "#ffffff" if contrast("#ffffff", bg) >= contrast("#000000", bg) else "#000000"


# ---------- the deck's fixed meanings ----------

ROLES = {"AI blue": "#4aa3ff", "AI blue (deep)": "#2f7fe6", "people": "#e2854a", "people (light)": "#ff8a47",
         "systems": "#7d858d", "focus orange": "#ff6b1a", "done green": "#12a58c", "test green": "#16b096",
         "gate red": "#cf2a4f", "warning amber": "#e8a93a"}
ROLE_DE = 25

# 3D colours the brand never recolours: actors, AI, focus glows, status, skin and hair, glass and windows, lights,
# safety yellow, and the soft sky. Greens (nature) and wood/cardboard browns are kept by rule in remap().
PROTECT = {
    "#4aa3ff", "#2f7fe6", "#1d4f99", "#9fd0ff", "#cfe6ff", "#e8f1ff", "#a8d3ff", "#9cc4ee", "#c4dfff", "#dbe9fb",
    "#ff8a47", "#e2854a", "#ffb13b", "#f2a65a", "#d9744a", "#e08a3c", "#c46f2a",
    "#9aa3ad", "#7d858d", "#5f6f80",
    "#12a58c", "#16b096", "#cf2a4f", "#e0645a", "#ff5a4d", "#e8a93a", "#075449", "#88d6c6", "#e2f9f4", "#ffd791",
    "#3fd6b4", "#ff6a5c", "#d9534f", "#008474", "#1f8a7d", "#4cc2b2",
    "#e9c6a5", "#3a2e28", "#6b4a32", "#1f1b18", "#a8784a", "#4a3b30",
    "#46525d", "#ffcf86", "#fff6dc", "#ffe3a0", "#ffd8a0", "#ffd49a", "#f0d9a6", "#7d9fb2", "#cfeef2", "#e6f7f9",
    "#20344b", "#2f353b", "#f2c230", "#f2b630", "#c4d8f0", "#e6eef9", "#f1f6fd", "#050a14", "#0b1324", "#111a2c",
    "#ffffff", "#000000",
}


def collisions(colors):
    """Brand colours too close to a deck meaning: [(brand hex, role, ΔE)]."""
    out = []
    for c in colors:
        for name, r in ROLES.items():
            d = delta_e(c, r)
            if d < ROLE_DE:
                out.append((c, name, round(d, 1)))
    return out


# ---------- the brand palette, normalised ----------

def _hex(node, key="hex"):
    if isinstance(node, str):
        return node
    if isinstance(node, dict):
        return node.get(key)
    return None


def palette(brand):
    col = brand.get("color") or {}
    ne = col.get("neutrals") or {}
    ink, paper = ne.get("ink") or "#1f2328", ne.get("paper") or "#ffffff"
    panel = ne.get("panel") or mix(paper, ink, 0.05)
    line = ne.get("line") or mix(paper, ink, 0.16)
    primary = _hex(col.get("primary")) or ink
    chroma = [primary] + [_hex(c) for c in (col.get("secondary") or []) + (col.get("accents") or []) if _hex(c)]
    bad = {c for c, _, _ in collisions(chroma)}
    usable = [c for c in chroma if c not in bad and oklch(c)[1] >= 0.04]
    dk = col.get("dark") or {}
    iL, iC, ih = oklch(ink)
    dark_tint = min(iC, 0.06)
    d_paper = dk.get("paper") or from_oklch(0.17, dark_tint, ih)
    d_panel = dk.get("panel") or from_oklch(0.22, dark_tint, ih)
    d_line = dk.get("line") or from_oklch(0.33, dark_tint * 0.8, ih)
    # dark surfaces stay near-neutral with a hint of the brand: a saturated navy card swallows the scene and the meaning colours
    def quiet_dark(h, L):
        hL, hC, hh = oklch(h)
        return h if hC <= 0.045 else from_oklch(L, 0.04, hh)
    d_paper, d_panel, d_line = quiet_dark(d_paper, 0.17), quiet_dark(d_panel, 0.22), quiet_dark(d_line, 0.33)
    d_ink = dk.get("ink") or ("#ffffff" if luminance(paper) > 0.8 else paper)
    sign = ink if luminance(ink) < 0.06 else d_paper
    # the action colour: the brand primary when it reads as a button on paper and means nothing else, else ink
    action = primary if (primary not in bad and contrast(primary, paper) >= 3) else ink
    action_d = action if contrast(action, d_panel) >= 3 else readable(action, d_panel, 3)
    p = {
        "ink": ink, "paper": paper, "panel": panel, "line": line, "primary": primary, "action": action,
        "actionDark": action_d, "actionOn": on(action), "actionOnDark": on(action_d),
        "mute": readable(mix(ink, paper, 0.42), paper, 4.5), "muteDark": readable(mix(d_ink, d_paper, 0.4), d_panel, 4.5),
        "soft": readable(action if action != ink else (usable[0] if usable else ink), paper, 4.5),
        "softDark": readable(action_d if action_d != ink else (usable[0] if usable else d_ink), d_panel, 4.5),
        "darkPaper": d_paper, "darkPanel": d_panel, "darkLine": d_line, "darkInk": d_ink,
        "sign": sign, "signText": readable(usable[0], sign, 4.5) if usable else on(sign),
        "accents": usable, "collide": sorted(bad),
        "hero": (col.get("hero") or {}).get("bg") if isinstance(col.get("hero"), dict) else None,
    }
    p["hero"] = p["hero"] or (ink if luminance(ink) < 0.05 else d_paper)
    p["heroGlow"] = usable[0] if usable else None
    return p


# ---------- 3D: recolour material literals; canvas: recolour sign colours ----------

def _neutral_target(L, P):
    """A default neutral at lightness L, moved to the brand's neutral temperature (paper side, or ink side when dark)."""
    light = [oklab(P[k]) for k in ("paper", "panel", "line")]
    la, lb = sum(x[1] for x in light) / 3, sum(x[2] for x in light) / 3
    lc, lh = min(math.hypot(la, lb), 0.025), math.degrees(math.atan2(lb, la)) % 360
    iL, iC, ih = oklch(P["ink"])
    if L >= 0.6:
        return from_oklch(L, lc, lh)
    t = 1 - L / 0.6
    dc = min(iC, 0.07) * t + lc * (1 - t)
    return from_oklch(L, dc, ih if iC > 0.02 else lh)


AI_HUE = None  # set below from the AI blue


def remap(P, literals):
    """{default hex: brand hex} for every 3D literal made through mat()."""
    out = {}
    accents = P["accents"]
    for h in sorted(set(x.lower() for x in literals)):
        if h in PROTECT:
            continue
        L, C, hue = oklch(h)
        if C >= 0.06 and abs(hue - AI_HUE) <= 22:   # anything blue in the world means AI: agent cells keep it
            continue
        if C >= 0.05 and 95 <= hue <= 165:          # nature greens
            continue
        if 0.03 <= C <= 0.14 and 40 <= hue <= 95 and 0.3 <= L <= 0.9:   # wood, cardboard, sand
            continue
        if C < 0.05:
            t = _neutral_target(L, P)
        elif accents:
            best = min(accents, key=lambda a: min(abs(oklch(a)[2] - hue), 360 - abs(oklch(a)[2] - hue)))
            bL, bC, bh = oklch(best)
            t = from_oklch(0.5 * L + 0.5 * bL, min(bC, max(C, 0.05)), bh)
        else:                                      # a monochrome brand: decor becomes its greys
            t = _neutral_target(L, P)
        if t != h:
            out[h] = t
    return out


AI_HUE = oklch(ROLES["AI blue (deep)"])[2]


def canvas(P):
    """Sign, tag, plate, board and floor colours (the engine routes every one through CK())."""
    sign, text = P["sign"], P["signText"]
    dark = {k: sign for k in ("#2c3036", "#1f2a3d", "#18233a", "#2c3e50", "#1d2024")}
    light = {"#eeebe4": P["paper"], "#f4efe4": P["paper"]}
    return {**dark, **light, "#ff9a5c": text, "#ffffff": on(sign) if on(sign) == "#000000" else "#ffffff",
            "#a7b2c6": readable(mix(on(sign), sign, 0.35), sign, 4.5), "#2b2e33": P["ink"], "#1f2328": P["ink"],
            "#3b3f45": readable(mix(P["ink"], P["paper"], 0.2), P["paper"], 7), "#ff6b1a": P["action"],
            "#a94712": P["soft"], "#ece8df": mix(P["paper"], "#e8e4dc", 0.5)}


# ---------- assets: the logo, images, fonts ----------

SVG_BAD = re.compile(r"<script|<foreignObject|\bon\w+\s*=|(?:href|src)\s*=\s*['\"](?!#|data:)", re.I)


def svg_text(path):
    s = Path(path).read_text(encoding="utf-8")
    if SVG_BAD.search(s):
        raise ValueError(f"{path} has scripts or external references; sanitise it with brand_collect.py.")
    s = re.sub(r"<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--.*?-->", "", s, flags=re.S).strip()
    if "viewBox" not in s:
        raise ValueError(f"{path} needs a viewBox.")
    return s


def svg_mono(svg):
    """Every painted fill and stroke becomes currentColor (masks and recolouring use this)."""
    s = re.sub(r'(fill|stroke)\s*=\s*"(?!none|url)[^"]*"', r'\1="currentColor"', svg)
    s = re.sub(r"(fill|stroke)\s*:\s*(?!none|url)[^;\"']+", r"\1:currentColor", s)
    if not re.search(r"<svg[^>]*\bfill=", s):
        s = s.replace("<svg", '<svg fill="currentColor"', 1)
    return s


def svg_aspect(svg):
    m = re.search(r'viewBox\s*=\s*"([-\d.eE\s,]+)"', svg)
    if not m:
        return 1.0
    v = [float(x) for x in re.split(r"[\s,]+", m.group(1).strip())]
    return round(v[2] / v[3], 4) if len(v) == 4 and v[3] else 1.0


def data_uri(path):
    p = Path(path)
    mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml",
            ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf"}.get(p.suffix.lower())
    if not mime:
        raise ValueError(f"Unsupported asset type: {p.name}")
    return f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"


def svg_uri(svg):
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode()


def css_str(s):
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


# ---------- the theme ----------

def face(spec, fallback):
    use = (spec or {}).get("use") or fallback
    return use if any(q in use for q in "'\",") else f"'{use}'"


def theme(pack, renderer_html):
    """Return (payload for the tour-brand slot, CSS for the tour-brand-css slot, report)."""
    pack = Path(pack)
    brand = json.loads((pack / "brand.json").read_text(encoding="utf-8"))
    client = brand["client"]
    P = palette(brand)
    report = {"collide": P["collide"], "assets": {}, "warnings": []}

    # logo: the mono SVG for masks and canvas marks
    logo = brand.get("logo") or {}
    pick = (logo.get("symbol") if (logo.get("symbol") or {}).get("file") else None) or logo.get("mono") or logo.get("primary") or {}
    lockup = logo.get("mono") or logo.get("primary") or {}
    mark_svg = svg_mono(svg_text(pack / pick["file"])) if pick.get("file") else None
    lock_svg = svg_mono(svg_text(pack / lockup["file"])) if lockup.get("file") else mark_svg
    word = None
    if lock_svg and mark_svg and lock_svg != mark_svg and svg_aspect(lock_svg) < 1.2:
        lock_svg, word = mark_svg, logo.get("wordmark") or client["name"]
    for name, svg in (("mark", mark_svg), ("lockup", lock_svg)):
        if svg:
            report["assets"][name] = len(svg)

    # fonts: inline open stand-ins when collected, else the Google Fonts stylesheet
    T = brand.get("type") or {}
    text_f, disp_f = face(T.get("text"), "Inter"), face(T.get("display"), face(T.get("text"), "Inter"))
    font_css, imports = [], []
    for role in ("text", "display"):
        spec = T.get(role) or {}
        for f in spec.get("files") or []:
            uri = data_uri(pack / f["file"])
            report["assets"][f["file"]] = len(uri)
            font_css.append(f"@font-face{{font-family:{css_str(f['family'])};src:url({uri}) format('woff2');"
                            f"font-weight:{f.get('weight', '100 900')};font-style:{f.get('style', 'normal')};"
                            f"{'font-stretch:' + f['stretch'] + ';' if f.get('stretch') else ''}font-display:block}}")
        if not spec.get("files") and spec.get("google"):
            imports.append(spec["google"])
    imp = ("@import url(" + css_str("https://fonts.googleapis.com/css2?" + "&".join("family=" + g.replace(" ", "+") for g in dict.fromkeys(imports)) + "&display=block") + ");") if imports else ""
    text_stack = f"{text_f},'Inter',ui-sans-serif,system-ui,sans-serif"
    disp_stack = f"{disp_f},{text_stack}"
    fam = lambda s: s.split(",")[0].strip("'\"")
    weights = sorted({int(w) for w in re.findall(r"\b([1-9]00)\b", json.dumps(T))} | {500, 700, 800})
    faces = [f"{w} 40px '{fam(text_stack)}'" for w in weights if 400 <= w <= 900][:5]

    # images
    im = brand.get("imagery") or {}
    hero = (im.get("hero") or [None])[0]
    hero_uri = data_uri(pack / hero["file"]) if hero and hero.get("file") else None
    if hero_uri:
        report["assets"][hero["file"]] = len(hero_uri)
    treat = im.get("treatment", "full")

    # shape, style, motif
    shp = brand.get("shape") or {}
    rad = max(0, min(16, int(shp.get("radius", 8))))
    ui = dict((brand.get("style") or {}).get("ui") or {})
    labels = ui.get("labels") or ((T.get("labels") or {}).get("case")) or "none"
    track = (T.get("labels") or {}).get("tracking", ".12em")
    disp = T.get("display") or {}
    motif = brand.get("motif") or {}

    # the CSS: tokens first, then type, shape, hero, the lockup mark
    hero_bg, glow = P["hero"], P["heroGlow"]
    css = [imp, *font_css, ":root{",
           f"--font:{text_stack};--font-display:{disp_stack};",
           f"--primary:{P['action']};--primary-accent:{P['action']};--brand-400:{P['action']};--brand-200:{readable(P['actionDark'], hero_bg, 4.5)};",
           f"--primary-foreground:{P['actionOn']};--brand-mark:{P['action']};",
           f"--primary-soft-foreground:light-dark({P['soft']},{P['softDark']});--info-soft-foreground:light-dark({P['soft']},{P['softDark']});",
           f"--foreground:light-dark({P['ink']},{P['darkInk']});--card:light-dark({P['paper']},{P['darkPanel']});",
           f"--muted:light-dark({P['panel']},{P['darkPaper']});--muted-foreground:light-dark({P['mute']},{P['muteDark']});",
           f"--accent:light-dark({mix(P['panel'], P['line'], .45)},{mix(P['darkPanel'], P['darkLine'], .5)});--border:light-dark({P['line']},{P['darkLine']});",
           f"--hairline:light-dark({mix(P['line'], P['ink'], .12)},rgb(255 255 255 / .18));--hairline-strong:light-dark({mix(P['line'], P['ink'], .3)},rgb(255 255 255 / .34));",
           f"--bar:light-dark({P['ink'] if luminance(P['ink']) < .08 else P['darkPaper']},{P['darkPaper']});--pin:light-dark({P['paper']}f2,{P['darkPanel']}f2);",
           f"--hero-bg:{hero_bg};--hero-grad:linear-gradient(160deg,{mix(hero_bg, '#ffffff', .06)} 0%,{hero_bg} 52%,{mix(hero_bg, '#000000', .35)} 100%);",
           f"--hero-glow-a:{('color-mix(in srgb,' + glow + ' 34%,transparent)') if glow else 'transparent'};--hero-glow-b:transparent;",
           f"--radius:{rad}px;--radius-lg:{min(16, rad + (2 if rad else 0))}px;"
           + (f"--b-logo:url({css_str(svg_uri(lock_svg))});--b-logo-a:{svg_aspect(lock_svg)};" if lock_svg else "")
           + (f"--b-mark:url({css_str(svg_uri(mark_svg))});--b-mark-a:{svg_aspect(mark_svg)};" if mark_svg else ""),
           "}",
           "body{font-feature-settings:normal}",
           f".dk h2,.dk.hero h2,.dk .lvl b{{font-family:var(--font-display);"
           f"font-weight:{int(disp.get('weight', 700))};{'letter-spacing:' + disp['tracking'] + ';' if disp.get('tracking') else ''}"
           f"{'font-stretch:' + disp['stretch'] + ';' if disp.get('stretch') else ''}{'text-transform:uppercase;' if disp.get('case') == 'upper' else ''}}}"
           # compact numbers keep the display family at normal width, so tiles wrap as in the default look
           f".dk .t5 .v,.dk .mt .v,.dk .kpi .kv b,.dk .claims .cv,.dk .q::before{{font-family:var(--font-display);font-weight:{min(800, int(disp.get('weight', 700)))}}}",
           # a card that still overflows in the brand's type is zoomed a little (brand.js sets the class), never scrolled
           ""]
    if labels == "upper":
        css.append(f".dk .lbl,.dk .place,.dk .section-title,.dk .kpi .kl,.dk .mt .l,.dk .t5 .lbl,.chip,.dk .deck-step,.dk-team small,.dk.hero .heyebrow,.dk.hero dt{{text-transform:uppercase;letter-spacing:{track}}}")
    if rad <= 8:
        css.append(f".dk>.in,.dk.hero>.in,.dk .box,.dk .kpi,.dk .mt,.dk .t5,.dk .q,.dk .note,.dk .trio>div,.dk .io,.dkhead,.mmap,.dkpick{{border-radius:{rad}px}}"
                   f".dk .flow li,.dk .claims li,.dk .pf,.dk .lnk{{border-radius:{max(0, rad - 2)}px}}")
    if rad == 0:
        css.append(".sctl,.sctl button,.chip,.pin,.pin b,.dk .deck-step,.dk .tags span,.sbar span,.dk .srcs a,.dk .srcs i,.dk .srcs button,.dk.hero .hband,.dk.hero .hppl{border-radius:0}")
    if shp.get("rules") == "hairline":
        css.append(".dk>.in{box-shadow:0 0 0 1px var(--border),0 16px 40px light-dark(rgb(16 24 40 / .10),rgb(0 0 0 / .45))}.dk .box,.dk .kpi,.dk .mt,.dk .t5{background:transparent;box-shadow:inset 0 0 0 1px var(--border)}")
    # hero: the photo (or the logo and motif) on the brand's dark
    css.append(".dk.hero{--brand-400:var(--brand-200)}.dk.hero .runner{display:none}")
    if hero_uri:
        # full colour, mono (grey) or duotone (the image takes the brand colour's hue, keeping its light)
        # hero text always sits on the brand's dark: a fade from the left, and darker bands for the eyebrow (top) and the facts (bottom)
        fade = (f"linear-gradient(180deg,color-mix(in srgb,{hero_bg} 78%,transparent) 0%,transparent 26%,transparent 58%,color-mix(in srgb,{hero_bg} 86%,transparent) 100%),"
                f"linear-gradient(90deg,{hero_bg} 0%,{hero_bg} 36%,color-mix(in srgb,{hero_bg} 66%,transparent) 64%,color-mix(in srgb,{hero_bg} 30%,transparent) 100%)")
        tint = P["action"] if P["action"] != P["ink"] else (glow or P["action"])
        img = f"url({css_str(hero_uri)}) {hero.get('focus', '70% 30%')}/cover no-repeat"
        if treat == "duotone":
            css.append(f".dk.hero .hdecor{{background:{fade},linear-gradient({tint},{tint}),{img};background-blend-mode:normal,normal,color,normal}}")
        else:
            css.append(f".dk.hero .hdecor{{background:{fade},{img}}}" + (".dk.hero .hdecor{filter:grayscale(1) contrast(1.05)}" if treat == "mono" else ""))
    elif lock_svg:
        css.append(f".dk.hero .hdecor::before{{content:\"\";position:absolute;right:-6%;top:12%;width:52%;aspect-ratio:var(--b-logo-a);background:rgb(255 255 255 / .07);"
                   f"-webkit-mask:var(--b-logo) center/contain no-repeat;mask:var(--b-logo) center/contain no-repeat}}")
    if motif.get("kind") == "stripes":
        n = max(1, min(5, int(motif.get("count", 3))))
        css.append(f".dk.hero .hrule{{width:{14 * n}px;height:14px;border-radius:0;background:repeating-linear-gradient(90deg,var(--hero-fg) 0 8px,transparent 8px 14px);"
                   f"transform:skewX({-abs(int(motif.get('angle', 25)))}deg)}}")
    # the client's mark beside the AI/RUN lockup, and in the card corner
    if word:
        css.append(".client-word{flex:none;font:800 17px/1 var(--font-display);letter-spacing:.02em;color:var(--foreground);margin-left:-6px}"
                   ".dk.hero .client-word{font-size:21px;color:var(--hero-fg)}")
    if lock_svg:
        css.append(".client-x{flex:none;margin:0 -4px;font-size:15px;font-weight:500;color:var(--muted-foreground)}"
                   ".client-mark{flex:none;display:block;height:24px;aspect-ratio:var(--b-logo-a);max-width:120px;background:currentColor;"
                   "-webkit-mask:var(--b-logo) left center/contain no-repeat;mask:var(--b-logo) left center/contain no-repeat;color:var(--foreground)}"
                   ".dk.hero .client-x{color:var(--hero-muted)}.dk.hero .client-mark{height:30px;color:var(--hero-fg)}"
                   "@media(max-width:760px){.dkhead .client-mark{height:20px}}")
    if mark_svg and ui.get("corner", True):
        css.append(".dk:not(.hero)>.in{position:relative}.dk:not(.hero)>.in::after{content:\"\";position:absolute;top:clamp(14px,1.2vw,22px);right:clamp(14px,1.2vw,22px);"
                   "height:16px;aspect-ratio:var(--b-mark-a);max-width:46px;background:var(--foreground);opacity:.9;"
                   "-webkit-mask:var(--b-mark) center/contain no-repeat;mask:var(--b-mark) center/contain no-repeat;pointer-events:none}"
                   ".dk:not(.hero) .hd{padding-right:54px}")
    css_text = "\n".join(c for c in css if c)

    literals = re.findall(r"""['"](#[0-9a-fA-F]{6})['"]""", renderer_html[renderer_html.find('<script type="module">'):])
    names = [client["name"]] + [a for a in client.get("accounts") or [] if a and a != client["name"]]
    objects = [{k: o.get(k) for k in ("id", "name", "slots", "scale", "colors", "builder", "size")} for o in brand.get("objects") or []]
    code_path = pack / "objects.js"
    code = code_path.read_text(encoding="utf-8") if code_path.is_file() else ""
    if "</script" in code.lower():
        raise ValueError("objects.js must not contain a closing script tag.")
    payload = {
        "version": 1,
        "client": {"name": client["name"], "slug": client["slug"], "status": client.get("status", "draft"), "names": names},
        "skin": {"remap": remap(P, literals), "canvas": canvas(P), "font": text_stack.replace(",", ", "),
                 "faces": faces, "focus": "#ff6b1a"},
        "palette": {k: P[k] for k in ("ink", "paper", "panel", "line", "primary", "action", "sign", "signText", "darkPaper", "hero")}
                   | {"accent": P["accents"][0] if P["accents"] else P["action"], "accents": P["accents"]},
        "logo": {"mark": mark_svg, "markAspect": svg_aspect(mark_svg) if mark_svg else None,
                 "lockup": lock_svg, "lockupAspect": svg_aspect(lock_svg) if lock_svg else None, "word": word},
        "ui": {"progress": ui.get("progress", "default"), "wipe": ui.get("wipe", "none"), "tiles": ui.get("tiles", "default"),
               "labels": labels, "corner": bool(ui.get("corner", True))},
        "motif": {k: motif.get(k) for k in ("kind", "count", "angle", "colors", "name")} if motif.get("kind") else None,
        "objects": objects, "world": brand.get("world") or None, "code": code or None,
    }
    report["size"] = len(json.dumps(payload)) + len(css_text)
    return payload, css_text, report
