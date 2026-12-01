"""Read tour inputs and compare the snapshots used by each stage."""

import hashlib
import json
import re


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def read_team(path):
    team = read_json(path)
    info = team.get("team") if isinstance(team, dict) else None
    if not isinstance(info, dict) or not isinstance(info.get("name"), str) or not info["name"].strip():
        raise ValueError("Expected an M2 submission with team.name.")
    return team


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def source_sha256(data):
    canonical = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return sha256(canonical.encode("utf-8"))


def payload_pattern(element_id):
    return re.compile(rf'(<script type="application/json" id="{element_id}">)(.*?)</script>', re.S)


def embedded(html, element_id):
    match = payload_pattern(element_id).search(html)
    if not match:
        raise ValueError(f"The HTML has no {element_id} block.")
    return json.loads(match[2])


BRAND_CSS = re.compile(r'(<style id="tour-brand-css">)(.*?)</style>', re.S)


def renderer_sha256(html):
    """The renderer without its data: team, route and brand never make a slide catalogue stale."""
    for element_id in ("team-data", "tour-route", "tour-brand"):
        html = payload_pattern(element_id).sub(r"\1</script>", html, count=1)
    html = BRAND_CSS.sub(r"\1</style>", html, count=1)
    return sha256(html.encode("utf-8"))


def flow_indices(data):
    """The original M2 indices of steps the renderer keeps in its line."""
    for index, entry in enumerate((data.get("automation") or {}).get("flow") or []):
        step = entry.get("step")
        if step is not None and step != "None" and str(step).strip():
            yield index


def flatten(node, path=""):
    if isinstance(node, dict):
        for key, value in node.items():
            yield from flatten(value, f"{path}.{key}" if path else key)
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from flatten(value, f"{path}[{index}]")
    elif isinstance(node, (str, int, float)) and not isinstance(node, bool):
        if not str(node).startswith("data:"):
            yield path, str(node)


def resolve(data, path):
    """Resolve an M2 field path. Empty brackets select all items in an array."""
    if not re.fullmatch(r"[^.\[\]]+(?:\[\d*\])*(?:\.[^.\[\]]+(?:\[\d*\])*)*", path):
        return []
    nodes = [data]
    for part in re.findall(r"[^.\[\]]+|\[\d*\]", path):
        matches = []
        for node in nodes:
            if part.startswith("[") and isinstance(node, list):
                if part == "[]":
                    matches.extend(node)
                else:
                    index = int(part[1:-1])
                    if index < len(node):
                        matches.append(node[index])
            elif isinstance(node, dict) and part in node:
                matches.append(node[part])
        nodes = matches
    return nodes


def norm(text):
    return re.sub(r"\s+", " ", str(text or "")).strip()


NUM = re.compile(r"(?<![\w.])[-+]?\d[\d,]*(?:\.\d+)?%?")


def numbers(text):
    values = set()
    for token in NUM.findall(str(text)):
        token = token.lstrip("+-").rstrip("%").replace(",", "")
        if "." in token:
            token = token.rstrip("0").rstrip(".")
        values.add(token.lstrip("0") or "0")
    return values
