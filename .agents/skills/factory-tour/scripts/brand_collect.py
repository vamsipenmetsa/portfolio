#!/usr/bin/env python3
"""Stage B3 · collect: fetch a client's brand sources and extract the evidence brand.json is written from.

  python3 brand_collect.py brands/<slug>                    # reads brands/<slug>/sources.json, fetches, extracts
  python3 brand_collect.py brands/<slug> --offline          # re-extract from what was fetched before
  python3 brand_collect.py brands/<slug> --fonts "Archivo:wdth,wght@62..125,400..900" "Inter:wght@400..800"

sources.json (written in B2, research, by the agent):
  {"brand": "adidas", "queries": ["adidas brand guidelines", ...],
   "sources": [{"id": "S1", "url": "https://www.adidas-group.com/en/", "kind": "site", "why": "…", "accessed": "2026-11-29"},
               {"id": "S2", "url": "https://upload.wikimedia.org/…/Adidas_2022_logo.svg", "kind": "logo", "why": "…"},
               {"id": "S3", "file": "~/Downloads/brandbook.pdf", "kind": "brandbook", "why": "supplied by the user"}]}
kind: site (a page probed in Chromium: computed styles, :root variables, loaded fonts, header logo, og:image, a
      screenshot) · css · logo (SVG or raster) · brandbook or report (PDF) · image · press · page · wiki · aggregator · user

Writes inside the pack:
  sources/<id>.*        fetched files (status, size, sha256 in evidence.json); failed fetches are recorded, not fatal
  marks/<id>.svg        logos as one evenodd path in currentColor (transforms applied); <id>-color.svg keeps the fills
  assets/candidates/    images ≤ 1600 px, JPEG, ≤ 350 KB, ready to cite as hero or gallery images
  assets/fonts/         only the open Google Fonts stand-ins named with --fonts (latin subset, woff2)
  evidence.json         swatches and named variables apart from pixel counts, near-identical colours merged, framework
                        variables (--bs-*, --tw-*, --mui-* …) skipped; fonts; @font-face names; marks; images; PDFs;
                        computed styles; every item names its source id

Requests carry only the public brand name and URLs, never team data. Proprietary font files are never downloaded.
Needs Pillow; Playwright for sites; poppler (pdftotext, pdffonts, pdfimages, pdftocairo, pdfinfo) for PDFs.
"""
import argparse, collections, datetime, hashlib, html.parser, io, json, math, os, re, shutil, subprocess, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 brand-research/1.0'
FRAMEWORK_VARS = re.compile(r'^--(bs|tw|mui|chakra|wp--preset|swiper|plyr|fa|ck|ant|el|v|vp|md|mdc|joy|rs|toastify|reach|radix)-', re.I)
IMAGE_EDGE, IMAGE_BYTES = 1600, 350_000

# ---------- colours ----------
def hexnorm(s):
    s = s.strip().lower()
    m = re.fullmatch(r'#([0-9a-f]{3}|[0-9a-f]{6})', s)
    if m:
        h = m.group(1); return '#' + (''.join(c*2 for c in h) if len(h) == 3 else h)
    m = re.fullmatch(r'rgba?\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:[\s,/]+[\d.]+%?)?\s*\)', s)
    if m:
        return '#' + ''.join('%02x' % min(255, round(float(v))) for v in m.groups())
    return None
COLOR_RE = re.compile(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)')

# ---------- svg: normalise to absolute paths with transforms applied ----------
def mat_mul(a, b): return [a[0]*b[0] + a[2]*b[1], a[1]*b[0] + a[3]*b[1], a[0]*b[2] + a[2]*b[3], a[1]*b[2] + a[3]*b[3], a[0]*b[4] + a[2]*b[5] + a[4], a[1]*b[4] + a[3]*b[5] + a[5]]
def parse_transform(t):
    M = [1, 0, 0, 1, 0, 0]
    for name, args in re.findall(r'(\w+)\s*\(([^)]*)\)', t or ''):
        v = [float(x) for x in re.findall(r'-?[\d.]+(?:e-?\d+)?', args)]
        if name == 'matrix' and len(v) == 6: T = v
        elif name == 'translate': T = [1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0]
        elif name == 'scale': T = [v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0]
        elif name == 'rotate':
            a = math.radians(v[0]); c, s = math.cos(a), math.sin(a); T = [c, s, -s, c, 0, 0]
            if len(v) == 3: T = mat_mul(mat_mul([1, 0, 0, 1, v[1], v[2]], T), [1, 0, 0, 1, -v[1], -v[2]])
        else: continue
        M = mat_mul(M, T)
    return M
def apply(M, x, y): return M[0]*x + M[2]*y + M[4], M[1]*x + M[3]*y + M[5]
def path_abs(d):
    """SVG path data -> list of (cmd, [points]) in absolute coordinates; H/V become L, S/T become C/Q."""
    toks = re.findall(r'[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?', d); out = []; i = 0; cx = cy = sx = sy = 0; cmd = None; lc = None
    num = lambda: float(toks[i])
    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]): cmd = toks[i]; i += 1
        if cmd in 'Zz': out.append(('Z', [])); cx, cy = sx, sy; lc = None; continue
        rel = cmd.islower(); C = cmd.upper()
        def take(n):
            nonlocal i; v = [float(t) for t in toks[i:i + n]]; i += n; return v
        if C == 'M':
            x, y = take(2); x, y = (cx + x, cy + y) if rel else (x, y); out.append(('M', [(x, y)])); cx, cy = sx, sy = x, y; cmd = 'l' if rel else 'L'
        elif C == 'L':
            x, y = take(2); x, y = (cx + x, cy + y) if rel else (x, y); out.append(('L', [(x, y)])); cx, cy = x, y
        elif C == 'H':
            x, = take(1); x = cx + x if rel else x; out.append(('L', [(x, cy)])); cx = x
        elif C == 'V':
            y, = take(1); y = cy + y if rel else y; out.append(('L', [(cx, y)])); cy = y
        elif C in 'CS':
            v = take(6 if C == 'C' else 4); pts = [(v[k] + (cx if rel else 0), v[k + 1] + (cy if rel else 0)) for k in range(0, len(v), 2)]
            if C == 'S': pts = [(2*cx - lc[0], 2*cy - lc[1]) if lc else (cx, cy)] + pts
            out.append(('C', pts)); lc = pts[1]; cx, cy = pts[2]; continue
        elif C in 'QT':
            v = take(4 if C == 'Q' else 2); pts = [(v[k] + (cx if rel else 0), v[k + 1] + (cy if rel else 0)) for k in range(0, len(v), 2)]
            if C == 'T': pts = [(2*cx - lc[0], 2*cy - lc[1]) if lc else (cx, cy)] + pts
            out.append(('Q', pts)); lc = pts[0]; cx, cy = pts[1]; continue
        elif C == 'A':
            rx, ry, rot, la, sw, x, y = take(7); x, y = (cx + x, cy + y) if rel else (x, y); out.append(('A', [(rx, ry), (rot, la), (sw, 0), (x, y)])); cx, cy = x, y
        lc = None
    return out
def path_str(cmds, M):
    sc = math.sqrt(abs(M[0]*M[3] - M[1]*M[2])); f = lambda v: ('%.2f' % v).rstrip('0').rstrip('.'); out = []
    for c, pts in cmds:
        if c == 'Z': out.append('Z')
        elif c == 'A':
            (rx, ry), (rot, la), (sw, _), (x, y) = pts; X, Y = apply(M, x, y); out.append(f'A{f(rx*sc)} {f(ry*sc)} {f(rot)} {int(la)} {int(sw)} {f(X)} {f(Y)}')
        else: out.append(c + ' '.join(f'{f(a)} {f(b)}' for a, b in (apply(M, x, y) for x, y in pts)))
    return ''.join(out)
def svg_fill_rules(root, tag):
    """Fills set in the SVG's own <style> (.cls{fill:#001eff}), by simple selector: .class, #id or element."""
    rules = {}
    for st in root.iter():
        if tag(st) != 'style': continue
        for sels, body in re.findall(r'([^{}]+)\{([^}]*)\}', st.text or ''):
            m = re.search(r'(?<![-\w])fill:\s*([^;]+)', body)
            if m:
                for sel in sels.split(','):
                    rules[sel.strip()] = m.group(1).strip()
    return rules


def normalise_svg(path, out_path):
    """Write a mark as paths only (transforms applied, fill="currentColor"); return its fills and size."""
    root = ET.parse(path).getroot(); tag = lambda e: e.tag.split('}')[-1]; paths, fills = [], collections.Counter()
    vb = root.get('viewBox') or '0 0 %s %s' % (re.sub(r'[^\d.]', '', root.get('width', '100')) or 100, re.sub(r'[^\d.]', '', root.get('height', '100')) or 100)
    rules = svg_fill_rules(root, tag)
    def walk(e, M, inherited=None):
        t = tag(e); M = mat_mul(M, parse_transform(e.get('transform')))
        if t in ('defs', 'clipPath', 'mask', 'style', 'title', 'desc', 'metadata', 'symbol'): return
        own = (re.search(r'fill:\s*([^;]+)', e.get('style', '')) or [None, None])[1] or e.get('fill')
        if not own:
            for sel in ['#' + (e.get('id') or '')] + ['.' + c for c in (e.get('class') or '').split()] + [t]:
                if sel in rules: own = rules[sel]; break
        fill = own.strip() if own else inherited
        if fill and fill.strip() != 'none': fills[fill.strip()] += 1
        d = None
        if t == 'path': d = e.get('d')
        elif t == 'polygon' or t == 'polyline':
            p = re.findall(r'-?[\d.]+', e.get('points', '')); d = 'M' + 'L'.join(f'{a} {b}' for a, b in zip(p[0::2], p[1::2])) + ('Z' if t == 'polygon' else '')
        elif t == 'rect':
            x, y, w, h = (float(e.get(k, 0) or 0) for k in ('x', 'y', 'width', 'height')); d = f'M{x} {y}H{x + w}V{y + h}H{x}Z'
        elif t in ('circle', 'ellipse'):
            cx, cy = float(e.get('cx', 0)), float(e.get('cy', 0)); rx = float(e.get('r', e.get('rx', 0))); ry = float(e.get('r', e.get('ry', 0)))
            d = f'M{cx - rx} {cy}A{rx} {ry} 0 1 0 {cx + rx} {cy}A{rx} {ry} 0 1 0 {cx - rx} {cy}Z'
        if d and (fill or '').strip() != 'none': paths.append(path_str(path_abs(d), M))
        for ch in e: walk(ch, M, fill)
    walk(root, [1, 0, 0, 1, 0, 0])
    if not paths: return None
    open(out_path, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"><path fill="currentColor" fill-rule="evenodd" d="{" ".join(paths)}"/></svg>\n')
    return {'fills': dict(fills), 'viewBox': vb, 'paths': len(paths)}

# ---------- raster marks: trace pixel boundaries, simplify ----------
def dp(pts, eps):
    if len(pts) < 3: return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]; L = math.hypot(x1 - x0, y1 - y0) or 1e-9; i, dm = 0, 0
    for k in range(1, len(pts) - 1):
        x, y = pts[k]; dd = abs((y1 - y0)*x - (x1 - x0)*y + x1*y0 - y1*x0)/L
        if dd > dm: i, dm = k, dd
    return dp(pts[:i + 1], eps)[:-1] + dp(pts[i:], eps) if dm > eps else [pts[0], pts[-1]]
def trace(img_path, out_path, max_side=640, eps=1.1):
    from PIL import Image
    im = Image.open(img_path).convert('RGBA'); im.thumbnail((max_side, max_side)); W, H = im.size; px = im.load()
    alpha = [px[x, y][3] for y in range(H) for x in range(W)]
    if min(alpha) < 128: fg = lambda p: p[3] >= 128                                          # transparent background: the mark is opaque
    else:
        border = [px[x, y] for x in range(W) for y in (0, H - 1)] + [px[x, y] for y in range(H) for x in (0, W - 1)]
        dark_bg = sum(.3*p[0] + .59*p[1] + .11*p[2] for p in border)/len(border) < 128
        fg = (lambda p: .3*p[0] + .59*p[1] + .11*p[2] > 128) if dark_bg else (lambda p: .3*p[0] + .59*p[1] + .11*p[2] < 128)
    on = [[fg(px[x, y]) for x in range(W)] for y in range(H)]; isf = lambda x, y: 0 <= x < W and 0 <= y < H and on[y][x]
    nxt = collections.defaultdict(list)
    for y in range(H):
        for x in range(W):
            if not on[y][x]: continue
            if not isf(x, y - 1): nxt[(x, y)].append((x + 1, y))
            if not isf(x + 1, y): nxt[(x + 1, y)].append((x + 1, y + 1))
            if not isf(x, y + 1): nxt[(x + 1, y + 1)].append((x, y + 1))
            if not isf(x - 1, y): nxt[(x, y + 1)].append((x, y))
    loops = []
    while nxt:
        start = next(iter(nxt)); loop = [start]; p = start
        while True:
            q = nxt[p].pop()
            if not nxt[p]: del nxt[p]
            if q == start: break
            loop.append(q); p = q
            if p not in nxt: break
        if len(loop) >= 8: loops.append(loop)
    if not loops: return None
    xs = [x for l in loops for x, _ in l]; ys = [y for l in loops for _, y in l]; x0, y0 = min(xs), min(ys)
    ds = []
    for l in loops:
        s = dp(l + [l[0]], eps)[:-1]
        if len(s) >= 3: ds.append('M' + 'L'.join(f'{x - x0} {y - y0}' for x, y in s) + 'Z')
    open(out_path, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {max(xs) - x0} {max(ys) - y0}"><path fill="currentColor" fill-rule="evenodd" d="{" ".join(ds)}"/></svg>\n')
    return {'loops': len(ds), 'size': [W, H]}

# ---------- html ----------
class Page(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(); self.meta, self.links, self.svgs, self.title, self._svg, self._depth, self._t = {}, [], [], '', None, 0, False
    def handle_starttag(self, t, a):
        a = dict(a)
        if t == 'meta' and (a.get('name') or a.get('property')): self.meta[(a.get('name') or a.get('property')).lower()] = a.get('content', '')
        if t == 'link': self.links.append(a)
        if t == 'title': self._t = True
        if t == 'svg' and self._svg is None:
            hint = ' '.join(str(a.get(k, '')) for k in ('class', 'id', 'aria-label', 'role', 'data-testid')).lower()
            self._svg = [hint, '<svg' + ''.join(f' {k}="{v}"' for k, v in a.items() if v is not None) + '>']; self._depth = 1; return
        if self._svg is not None:
            self._svg[1] += '<' + t + ''.join(f' {k}="{v}"' for k, v in a.items() if v is not None) + '>'
            if t == 'svg': self._depth += 1
    def handle_startendtag(self, t, a):
        if self._svg is not None: self._svg[1] += '<' + t + ''.join(f' {k}="{v}"' for k, v in dict(a).items() if v is not None) + '/>'
        else: self.handle_starttag(t, a)
    def handle_endtag(self, t):
        if t == 'title': self._t = False
        if self._svg is not None:
            self._svg[1] += f'</{t}>'
            if t == 'svg':
                self._depth -= 1
                if not self._depth: self.svgs.append(tuple(self._svg)); self._svg = None
    def handle_data(self, d):
        if self._t: self.title += d


def sanitise_svg(src, out_path):
    """Keep the fills (the colour logo) but drop scripts, foreign objects, event handlers and external references."""
    s = open(src, encoding='utf-8', errors='ignore').read()
    s = re.sub(r'<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<(script|foreignObject)\b.*?</\1>', '', s, flags=re.S | re.I)
    s = re.sub(r'\son\w+\s*=\s*(".*?"|\'.*?\')', '', s, flags=re.I)
    s = re.sub(r'\s(?:xlink:)?href\s*=\s*(["\'])(?!#|data:)[^"\']*\1', '', s, flags=re.I)
    if 'viewBox' not in s:
        m = re.search(r'<svg[^>]*\bwidth="([\d.]+)[^"]*"[^>]*\bheight="([\d.]+)', s)
        if m: s = s.replace('<svg', f'<svg viewBox="0 0 {m.group(1)} {m.group(2)}"', 1)
    open(out_path, 'w', encoding='utf-8').write(s.strip() + '\n')


def save_image(im, out):
    """≤ 1600 px on the long edge, JPEG, ≤ 350 KB (quality steps down until it fits)."""
    from PIL import Image
    im = im.convert('RGB'); im.thumbnail((IMAGE_EDGE, IMAGE_EDGE))
    for q in (82, 76, 70, 62, 54, 46):
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True, progressive=True)
        if buf.tell() <= IMAGE_BYTES or q == 46:
            open(out, 'wb').write(buf.getvalue()); return {'w': im.size[0], 'h': im.size[1], 'bytes': buf.tell(), 'quality': q}


def lab(h):
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    lin = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    r, g, b = lin(r), lin(g), lin(b)
    x, y, z = (.4124564*r + .3575761*g + .1804375*b) / .95047, .2126729*r + .7151522*g + .072175*b, (.0193339*r + .119192*g + .9503041*b) / 1.08883
    f = lambda t: t ** (1/3) if t > 216/24389 else (24389/27*t + 16) / 116
    return 116*f(y) - 16, 500*(f(x) - f(y)), 200*(f(y) - f(z))


def merge_close(colors, de=3.0):
    """Merge near-identical colours (ΔE < 3) into the most frequent one."""
    out = []
    for c in sorted(colors, key=lambda c: -c['count']):
        L = lab(c['hex'])
        for o in out:
            if math.dist(L, o['_lab']) < de:
                o['count'] += c['count']; o['from'] = sorted(set(o['from']) | set(c['from'])); o.setdefault('merged', []).append(c['hex']); break
        else:
            out.append({**c, '_lab': L})
    for o in out: o.pop('_lab', None)
    return out


PROBE_JS = r"""(brand) => {
  const abs = u => { try { return new URL(u, location.href).href; } catch (e) { return null; } };
  const vars = {}; for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    for (const r of rules || []) if (r.selectorText && /(^|,)\s*(:root|html|body)\b/.test(r.selectorText)) for (const p of r.style) if (p.startsWith('--')) vars[p] = r.style.getPropertyValue(p).trim(); }
  const cs = document.documentElement && getComputedStyle(document.documentElement); if (cs) for (const p of Object.keys(vars)) { const v = cs.getPropertyValue(p).trim(); if (v) vars[p] = v; }
  const pick = sel => { for (const el of document.querySelectorAll(sel)) { const r = el.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && r.top < 2400) return el; } return null; };
  const els = {}; for (const [k, sel] of Object.entries({body:'body', header:'header, [role=banner]', nav:'nav', h1:'h1', h2:'h2', link:'main a, a', button:'button, [class*=btn], [class*=button]', footer:'footer'})) {
    const el = pick(sel); if (!el) continue; const s = getComputedStyle(el);
    els[k] = {color:s.color, background:s.backgroundColor, font:s.fontFamily, weight:s.fontWeight, size:s.fontSize, tracking:s.letterSpacing, transform:s.textTransform, radius:s.borderRadius}; }
  const meta = n => { const m = document.querySelector(`meta[name="${n}"], meta[property="${n}"]`); return m ? m.content : null; };
  const hint = el => [el.id, el.getAttribute('class'), el.getAttribute('aria-label'), el.getAttribute('alt'), el.getAttribute('title'), el.getAttribute('src')].join(' ').toLowerCase();
  const b = String(brand || '').toLowerCase();
  const logos = [], imgs = [];
  for (const el of document.querySelectorAll('header svg, nav svg, a[href="/"] svg, [class*=logo] svg, svg[class*=logo], svg[aria-label]')) { const h = hint(el) + ' ' + hint(el.parentElement || el); if (logos.length < 4 && (/logo/.test(h) || (b && h.includes(b)) || el.closest('header'))) logos.push(el.outerHTML.slice(0, 200000)); }
  for (const el of document.querySelectorAll('img')) { const h = hint(el); if (/logo/.test(h) || (b && h.includes(b))) imgs.push(abs(el.currentSrc || el.src)); }
  return {title:document.title, themeColor:meta('theme-color'), ogImage:abs(meta('og:image') || ''), description:meta('description'),
    icons:[...document.querySelectorAll('link[rel*=icon]')].map(l => abs(l.href)).slice(0, 6), vars, elements:els,
    fonts:[...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family.replace(/["']/g, '')} ${f.weight} ${f.style}`))].slice(0, 30),
    logos, logoImages:[...new Set(imgs)].slice(0, 6)};
}"""


def probe(url, sid, D, timeout, brand, http1=False):
    """Open the page in Chromium (sites that refuse scripts often answer a browser), return status, html and findings.
    An HTTP/2 protocol error (some CDNs reset headless browsers) is retried once over HTTP/1.1."""
    from playwright.sync_api import sync_playwright, Error
    if not http1:
        try:
            return _probe(url, sid, D, timeout, brand, [])
        except Error as e:
            if 'ERR_HTTP2' not in str(e):
                raise
            print(f'  {sid}: HTTP/2 refused, retrying over HTTP/1.1')
    return _probe(url, sid, D, timeout, brand, ['--disable-http2'])


def _probe(url, sid, D, timeout, brand, args):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=args)
        try:
            ctx = b.new_context(viewport={'width': 1366, 'height': 900}, locale='en-US')
            page = ctx.new_page()
            resp = page.goto(url, wait_until='domcontentloaded', timeout=timeout * 1000)
            try: page.wait_for_load_state('networkidle', timeout=8000)
            except Exception: pass
            page.wait_for_timeout(1500)
            data = page.evaluate(PROBE_JS, brand)
            shot = os.path.join(D, 'sources', sid + '.png'); page.screenshot(path=shot)
            return (resp.status if resp else None), page.content(), data, shot
        finally:
            b.close()


def screenshot_colors(path, n=10):
    from PIL import Image
    im = Image.open(path).convert('RGB'); im.thumbnail((400, 400))
    q = im.quantize(colors=n, method=Image.Quantize.MEDIANCUT); pal = q.getpalette(); total = im.size[0] * im.size[1]
    return [{'hex': '#%02x%02x%02x' % tuple(pal[i*3:i*3 + 3]), 'share': round(c / total, 3)} for c, i in sorted(q.getcolors(), reverse=True)]


def css_color(v):
    v = v.strip()
    return hexnorm(v) if v and not v.startswith('var(') else None


def google_fonts(specs, D, timeout):
    """Download the latin woff2 of open Google Fonts stand-ins; return [{family, file, weight, stretch, style}]."""
    out = []
    os.makedirs(os.path.join(D, 'assets', 'fonts'), exist_ok=True)
    for spec in specs:
        url = 'https://fonts.googleapis.com/css2?family=' + urllib.parse.quote(spec, safe=':;,@.') + '&display=swap'
        try:
            _, _, body = fetch(url, timeout)
        except Exception as e:
            print(f'  font {spec}: failed · {e}'); continue
        css = body.decode('utf-8', 'ignore')
        for comment, block in re.findall(r'/\*\s*([\w-]+)\s*\*/\s*@font-face\s*{([^}]*)}', css):
            if comment != 'latin': continue
            fam = re.search(r"font-family:\s*'([^']+)'", block).group(1)
            src = re.search(r'url\(([^)]+)\)\s*format\([\'"]?woff2', block)
            if not src: continue
            w = re.search(r'font-weight:\s*([^;]+);', block); st = re.search(r'font-stretch:\s*([^;]+);', block); sty = re.search(r'font-style:\s*([^;]+);', block)
            name = re.sub(r'[^a-z0-9]+', '-', f"{fam}-{(sty.group(1) if sty else 'normal')}-{(w.group(1) if w else '400')}".lower()).strip('-') + '.woff2'
            dst = os.path.join(D, 'assets', 'fonts', name)
            try:
                _, _, data = fetch(src.group(1), timeout); open(dst, 'wb').write(data)
            except Exception as e:
                print(f'  font {fam}: failed · {e}'); continue
            out.append({'family': fam, 'file': os.path.relpath(dst, D), 'weight': w.group(1).strip() if w else '400', 'style': sty.group(1).strip() if sty else 'normal',
                        **({'stretch': st.group(1).strip()} if st else {}), 'bytes': len(data), 'from': 'google-fonts', 'spec': spec})
            print(f'  font {fam} {out[-1]["weight"]}: {len(data) // 1024} KB')
    return out


def fetch(url, timeout):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*', 'Accept-Language': 'en'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.headers.get('content-type', ''), r.read()


EXT = ('.html', '.htm', '.css', '.svg', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif')


def ext_for(url, ctype):
    ext = os.path.splitext(urllib.parse.urlparse(url).path)[1][:6].lower()
    # a server route (.ashx, .aspx, .php, no extension) says nothing about the file: the content type does
    if ext not in EXT: ext = ''
    return ext or ('.html' if 'html' in ctype else '.css' if 'css' in ctype else '.svg' if 'svg' in ctype else '.pdf' if 'pdf' in ctype
                   else '.png' if 'png' in ctype else '.webp' if 'webp' in ctype else '.jpg' if 'jpeg' in ctype else '.bin')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('brand_dir'); ap.add_argument('--offline', action='store_true', help='do not fetch; re-extract from sources/')
    ap.add_argument('--fonts', nargs='*', default=[], help='Google Fonts specs of the chosen open stand-ins, e.g. "Archivo:wdth,wght@62..125,400..900"')
    ap.add_argument('--no-browser', action='store_true', help='fetch sites with urllib only')
    ap.add_argument('--max-css', type=int, default=6); ap.add_argument('--timeout', type=int, default=25)
    a = ap.parse_args(); D = a.brand_dir; S = json.load(open(os.path.join(D, 'sources.json'), encoding='utf-8'))
    for sub in ('sources', 'marks', 'assets/candidates'): os.makedirs(os.path.join(D, sub), exist_ok=True)
    ev = {'brand': S.get('brand'), 'collected': datetime.date.today().isoformat(), 'sources': [], 'swatches': [], 'vars': [], 'colors': {},
          'fonts': collections.Counter(), 'fontFaces': [], 'marks': [], 'images': [], 'pdf': [], 'meta': [], 'computed': [], 'screens': [], 'fontFiles': []}
    fonts_from = collections.defaultdict(set); queue = list(S.get('sources', [])); seen = set()
    def add_colors(text, sid, weight=1):
        for m in COLOR_RE.finditer(text):
            h = hexnorm(m.group(0))
            if h: c = ev['colors'].setdefault(h, {'hex': h, 'count': 0, 'from': set()}); c['count'] += weight; c['from'].add(sid)
    def add_var(name, val, sid, where):
        h = css_color(val)
        if h and not FRAMEWORK_VARS.match(name): ev['vars'].append({'name': name, 'hex': h, 'from': sid, 'where': where})
    def css_extract(text, sid):
        add_colors(text, sid)
        for name, val in re.findall(r'(--[\w-]+)\s*:\s*([^;}{]+)', text): add_var(name, val, sid, 'css')
        for fam in re.findall(r'font-family\s*:\s*([^;}{]+)', text):
            f = re.sub(r'\s+', ' ', fam.strip().replace('!important', '').strip()); ev['fonts'][f] += 1; fonts_from[f].add(sid)
        for block in re.findall(r'@font-face\s*{([^}]*)}', text):
            fam = re.search(r'font-family\s*:\s*([^;]+)', block); src = re.findall(r'url\(([^)]+)\)', block)
            if fam: ev['fontFaces'].append({'family': fam.group(1).strip().strip('"\''), 'from': sid, 'src': [s.strip('"\'') for s in src][:2]})
    def html_extract(text, sid, s, base):
        P = Page(); P.feed(text)
        for blk in re.findall(r'<style[^>]*>(.*?)</style>', text, re.S | re.I): css_extract(blk, sid)
        for st in re.findall(r'style="([^"]*)"', text): add_colors(st, sid)
        icons = [urllib.parse.urljoin(base or '', l.get('href')) for l in P.links if 'icon' in (l.get('rel') or '') and l.get('href')]
        og = P.meta.get('og:image')
        ev['meta'].append({'from': sid, 'title': P.title.strip()[:160], 'themeColor': P.meta.get('theme-color'), 'ogImage': og, 'icons': icons[:6]})
        if P.meta.get('theme-color'): add_var('theme-color', P.meta['theme-color'], sid, 'meta')
        for k, (hint, svg) in enumerate(P.svgs):
            if 'logo' in hint or (S.get('brand') or '~').lower() in hint or k < 2:
                mark_from_svg_text(svg, f'{sid}-svg{k}', sid, 'inline-svg', hint)
        if base and og and f'{sid}-og' not in seen:
            queue.append({'id': f'{sid}-og', 'url': urllib.parse.urljoin(base, og), 'kind': 'image', 'parent': sid, 'why': 'og:image of ' + sid})
        if s.get('kind') == 'site' and base:
            host = urllib.parse.urlparse(base).netloc; n = 0
            for l in P.links:
                if 'stylesheet' in (l.get('rel') or '') and l.get('href') and n < a.max_css:
                    u = urllib.parse.urljoin(base, l['href'])
                    if urllib.parse.urlparse(u).netloc == host: n += 1; queue.append({'id': f'{sid}-css{n}', 'url': u, 'kind': 'css', 'parent': sid, 'why': 'stylesheet of ' + sid})
    def mark_from_svg_text(svg, mid, sid, kind, hint=''):
        f = os.path.join(D, 'sources', f'{mid}.svg'); open(f, 'w', encoding='utf-8').write(svg if 'xmlns' in svg else svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"', 1))
        try:
            out = os.path.join(D, 'marks', f'{mid}.svg'); info = normalise_svg(f, out)
            if info:
                sanitise_svg(f, os.path.join(D, 'marks', f'{mid}-color.svg'))
                ev['marks'].append({'file': os.path.relpath(out, D), 'color': os.path.relpath(os.path.join(D, 'marks', f'{mid}-color.svg'), D), 'from': sid, 'kind': kind, 'hint': hint.strip()[:80], **info})
        except ET.ParseError:
            pass
    while queue:
        s = queue.pop(0); sid = s['id']
        if sid in seen: continue
        seen.add(sid); kind = s.get('kind', 'page')
        rec = {k: s.get(k) for k in ('id', 'url', 'file', 'kind', 'why', 'accessed', 'parent') if s.get(k)}
        body, dst, probed = None, None, None
        try:
            if s.get('file'):
                src = os.path.expanduser(s['file']); src = src if os.path.isabs(src) else os.path.join(D, src)
                ext = os.path.splitext(src)[1] or '.bin'; dst = os.path.join(D, 'sources', sid + ext)
                if os.path.abspath(src) != os.path.abspath(dst): shutil.copyfile(src, dst)
                body, status = open(dst, 'rb').read(), 'file'
            else:
                cached = [f for f in os.listdir(os.path.join(D, 'sources')) if f.split('.')[0] == sid and not f.endswith(('.png', '.txt'))]
                if a.offline and cached:
                    dst = os.path.join(D, 'sources', cached[0]); body, status = open(dst, 'rb').read(), 'cached'
                    pj = os.path.join(D, 'sources', sid + '.probe.json')
                    if os.path.exists(pj): probed = json.load(open(pj))
                elif kind == 'site' and not a.no_browser:
                    status, text, probed, shot = probe(s['url'], sid, D, a.timeout, S.get('brand'))
                    body = text.encode('utf-8'); dst = os.path.join(D, 'sources', sid + '.html'); open(dst, 'wb').write(body)
                    json.dump(probed, open(os.path.join(D, 'sources', sid + '.probe.json'), 'w'), indent=1)
                    probed['shot'] = os.path.relpath(shot, D)
                else:
                    status, ctype, body = fetch(s['url'], a.timeout)
                    dst = os.path.join(D, 'sources', sid + ext_for(s['url'], ctype)); open(dst, 'wb').write(body)
            if isinstance(status, int) and status >= 400: raise RuntimeError(f'HTTP {status}')
            if not body: raise RuntimeError(f'empty response (HTTP {status}; a bot check?)')
            rec.update({'status': status, 'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest()[:16], 'saved': os.path.relpath(dst, D)})
        except Exception as e:
            rec.update({'status': 'failed', 'error': str(e)[:200]}); ev['sources'].append(rec); print(f'  {sid}: failed · {e}'); continue
        ev['sources'].append(rec); low = dst.lower(); print(f'  {sid}: {rec["status"]} · {len(body)//1024} KB · {kind}')
        try:
            if probed:
                for k, st in (probed.get('elements') or {}).items():
                    ev['computed'].append({'from': sid, 'element': k, **st})
                    for prop in ('color', 'background'):
                        h = hexnorm(st.get(prop) or '')
                        if h and not (st.get(prop) or '').startswith('rgba(0, 0, 0, 0'): ev['swatches'].append({'hex': h, 'from': sid, 'where': f'{k} {prop}'})
                    f = re.sub(r'\s+', ' ', st.get('font') or '')
                    if f: ev['fonts'][f] += 3; fonts_from[f].add(sid)
                for name, val in (probed.get('vars') or {}).items(): add_var(name, val, sid, ':root')
                for i, svg in enumerate(probed.get('logos') or []): mark_from_svg_text(svg, f'{sid}-logo{i}', sid, 'header-svg')
                for i, u in enumerate((probed.get('logoImages') or [])[:3]):
                    if u: queue.append({'id': f'{sid}-logoimg{i}', 'url': u, 'kind': 'logo', 'parent': sid, 'why': 'logo image on ' + sid})
                if probed.get('ogImage') and f'{sid}-og' not in seen: queue.append({'id': f'{sid}-og', 'url': probed['ogImage'], 'kind': 'image', 'parent': sid, 'why': 'og:image of ' + sid})
                ev['meta'].append({'from': sid, 'title': probed.get('title'), 'themeColor': probed.get('themeColor'), 'ogImage': probed.get('ogImage'), 'icons': probed.get('icons'), 'description': probed.get('description'), 'loadedFonts': probed.get('fonts')})
                if probed.get('shot'): ev['screens'].append({'from': sid, 'file': probed['shot'], 'colors': screenshot_colors(os.path.join(D, probed['shot']))})
            if low.endswith('.svg'):
                out = os.path.join(D, 'marks', sid + '.svg'); info = normalise_svg(dst, out)
                if info:
                    sanitise_svg(dst, os.path.join(D, 'marks', sid + '-color.svg'))
                    ev['marks'].append({'file': os.path.relpath(out, D), 'color': os.path.relpath(os.path.join(D, 'marks', sid + '-color.svg'), D), 'from': sid, 'kind': 'svg', **info})
            elif low.endswith('.pdf'):
                txt = subprocess.run(['pdftotext', '-layout', dst, '-'], capture_output=True, text=True).stdout
                open(os.path.join(D, 'sources', sid + '.txt'), 'w').write(txt)
                fonts = sorted({l.split()[0] for l in subprocess.run(['pdffonts', dst], capture_output=True, text=True).stdout.splitlines()[2:] if l.strip()})
                imgdir = os.path.join(D, 'sources', sid + '-img'); os.makedirs(imgdir, exist_ok=True); subprocess.run(['pdfimages', '-png', dst, os.path.join(imgdir, 'i')], capture_output=True)
                sw = collections.Counter(); svgdir = os.path.join(D, 'sources', sid + '-svg'); os.makedirs(svgdir, exist_ok=True)
                npages = int((re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', dst], capture_output=True, text=True).stdout) or [0, 0])[1])
                for pg in range(1, min(npages, 40) + 1):
                    f = os.path.join(svgdir, f'p{pg}.svg'); subprocess.run(['pdftocairo', '-svg', '-f', str(pg), '-l', str(pg), dst, f], capture_output=True)
                    if not os.path.exists(f): continue
                    t = open(f, encoding='utf-8', errors='ignore').read()
                    for m in re.finditer(r'fill="rgb\(([\d.]+)%,\s*([\d.]+)%,\s*([\d.]+)%\)"[^>]*d="M ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+) L ([\d.]+) ([\d.]+) Z', t):
                        r_, g_, b_ = (round(float(v)*2.55) for v in m.groups()[:3]); xs = [float(m.group(i)) for i in (4, 6, 8, 10)]; ys = [float(m.group(i)) for i in (5, 7, 9, 11)]
                        area = (max(xs) - min(xs))*(max(ys) - min(ys))
                        if area > 400: sw[('#%02x%02x%02x' % (r_, g_, b_), pg)] += area
                hexes_in_text = sorted({h.lower() for h in re.findall(r'#[0-9a-fA-F]{6}\b', txt)})
                imgs = []
                for f in sorted(os.listdir(imgdir)):
                    try:
                        from PIL import Image
                        im = Image.open(os.path.join(imgdir, f))
                        if min(im.size) >= 200 and im.mode != '1':
                            out = os.path.join(D, 'assets', 'candidates', f'{sid}-{f.split(".")[0]}.jpg'); info = save_image(im, out)
                            imgs.append({'file': os.path.relpath(out, D), 'from': sid, 'source_size': list(im.size), **info})
                    except Exception: pass
                ev['images'] += imgs
                for (h, p), area in sw.most_common(24): ev['swatches'].append({'hex': h, 'from': sid, 'where': f'pdf page {p}', 'area': round(area)})
                ev['pdf'].append({'from': sid, 'pages': npages, 'fonts': fonts, 'hexInText': hexes_in_text, 'text': os.path.relpath(os.path.join(D, 'sources', sid + '.txt'), D),
                                  'excerpt': re.sub(r'\s+', ' ', txt)[:600]})
            elif re.search(r'\.(png|jpe?g|webp|gif)$', low) and not probed:
                from PIL import Image
                im = Image.open(dst)
                if kind == 'logo':
                    out = os.path.join(D, 'marks', sid + '-traced.svg'); info = trace(dst, out)
                    if info: ev['marks'].append({'file': os.path.relpath(out, D), 'from': sid, 'kind': 'traced', **info})
                out = os.path.join(D, 'assets', 'candidates', sid + '.jpg'); info = save_image(im, out)
                ev['images'].append({'file': os.path.relpath(out, D), 'from': sid, 'source_size': list(im.size), **info})
            elif low.endswith('.css') or kind == 'css':
                css_extract(body.decode('utf-8', 'ignore'), sid)
            elif low.endswith(('.html', '.htm')) or kind in ('site', 'page', 'press', 'wiki'):
                html_extract(body.decode('utf-8', 'ignore'), sid, s, s.get('url'))
        except Exception as e:
            rec['extract_error'] = str(e)[:200]; print(f'    extract failed: {e}')
    if a.fonts and not a.offline:
        ev['fontFiles'] = google_fonts(a.fonts, D, a.timeout)
    colors = [{**c, 'from': sorted(c['from'])} for c in ev['colors'].values()]
    ev['colors'] = merge_close(colors)[:60]
    seen_sw = set(); ev['swatches'] = [w for w in ev['swatches'] if not ((w['hex'], w['from'], w['where']) in seen_sw or seen_sw.add((w['hex'], w['from'], w['where'])))]
    ev['fonts'] = [{'family': f, 'count': n, 'from': sorted(fonts_from[f])} for f, n in ev['fonts'].most_common(30)]
    json.dump(ev, open(os.path.join(D, 'evidence.json'), 'w'), indent=1, ensure_ascii=False)
    ok = sum(1 for s in ev['sources'] if s.get('status') not in ('failed',))
    print(f'evidence.json · {ok}/{len(ev["sources"])} sources · {len(ev["swatches"])} swatches · {len(ev["vars"])} variables · {len(ev["colors"])} colours · '
          f'{len(ev["fonts"])} font stacks · {len(ev["marks"])} marks · {len(ev["images"])} images · {len(ev["pdf"])} PDFs · {len(ev["fontFiles"])} font files')
    failed = [s['id'] for s in ev['sources'] if s.get('status') == 'failed']
    if failed: print('Failed (pick other sources for these): ' + ', '.join(failed))


if __name__ == '__main__':
    main()
