"""Make a page that imports three.js from a CDN open without the internet.

The page's import map points "three" and "three/addons/" at a CDN. Many company networks block that CDN, and the
page then hangs on its loading screen. inline_three() puts three.js and every addon the page uses (and the addons
those import) into the import map itself, as data: URLs. Files are fetched once into a cache folder and reused.
Relative imports inside an addon ("../utils/X.js") are rewritten to "three/addons/utils/X.js", so every module
is reached through the import map."""
import base64, json, os, posixpath, re, urllib.request

IMPORT_RE = re.compile(r"""(\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\2""")
MAP_RE = re.compile(r'<script type="importmap">(.*?)</script>', re.S)


def _fetch(url, cache):
    path = os.path.join(cache, re.sub(r'^https?://', '', url))
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with urllib.request.urlopen(url, timeout=60) as r:
            data = r.read()
        with open(path, 'wb') as f:
            f.write(data)
    return open(path, encoding='utf-8').read()


def _data_url(src):
    return 'data:text/javascript;base64,' + base64.b64encode(src.encode('utf-8')).decode('ascii')


def inline_three(page, cache):
    m = MAP_RE.search(page)
    if not m:
        return page
    imports = json.loads(m.group(1))['imports']
    core, addons = imports.get('three'), imports.get('three/addons/')
    if not core or not core.startswith('http'):
        return page
    out = {'three': _data_url(_fetch(core, cache))}
    todo = sorted(set(re.findall(r"""['"]three/addons/([^'"]+)['"]""", page)))
    done = set()
    while todo:
        rel = todo.pop()
        if rel in done or not addons:
            continue
        done.add(rel)
        src = _fetch(addons + rel, cache)

        def fix(mm):
            spec = mm.group(3)
            if spec.startswith('.'):
                tgt = posixpath.normpath(posixpath.join(posixpath.dirname(rel), spec))
                todo.append(tgt)
                spec = 'three/addons/' + tgt
            elif spec.startswith('three/addons/'):
                todo.append(spec[len('three/addons/'):])
            return mm.group(1) + mm.group(2) + spec + mm.group(2)

        out['three/addons/' + rel] = _data_url(IMPORT_RE.sub(fix, src))
    tag = '<script type="importmap">' + json.dumps({'imports': out}) + '</script>'
    return page[:m.start()] + tag + page[m.end():]
