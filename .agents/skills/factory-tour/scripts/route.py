"""Validate a route and bind its native slide selections to a full preview."""

from tour_data import flow_indices, read_json, source_sha256


ROUTE_TEXT = ("title", "lead", "body", "say", "note")
LINE_KINDS = {"intake", "analysis", "build", "test", "review", "check", "decision", "output"}


def line_spec(route):
    return route.get("line", {}) if isinstance(route, dict) else {}


def slide_entries(route):
    return route.get("slides") if isinstance(route, dict) else route


def slide_fields(entry):
    return entry if isinstance(entry, dict) else {"slide": entry}


def source_paths(src):
    return isinstance(src, list) and all(isinstance(path, str) for path in src)


def check_line(line, count):
    if not isinstance(line, dict):
        raise ValueError("route.line must be an object.")
    if "merge" in line and not isinstance(line["merge"], bool):
        raise ValueError("route.line.merge must be true or false.")
    steps = line.get("steps", [])
    if not isinstance(steps, list):
        raise ValueError("route.line.steps must be a list.")
    seen = set()
    for index, step in enumerate(steps, 1):
        where = f"route.line.steps[{index}]"
        if not isinstance(step, dict) or type(step.get("step")) is not int or not 1 <= step["step"] <= count:
            raise ValueError(f"{where} needs a step number in this team's flow (1 to {count}).")
        if step["step"] in seen:
            raise ValueError(f"{where} repeats step {step['step']}.")
        seen.add(step["step"])
        if "merge" in step:
            raise ValueError(f"{where}.merge belongs on route.line.merge.")
        if "kind" in step and (not isinstance(step["kind"], str) or step["kind"] not in LINE_KINDS):
            raise ValueError(f"{where}.kind must be one of {sorted(LINE_KINDS)}.")
        for key in ("out", "name"):
            if key in step and not isinstance(step[key], str):
                raise ValueError(f"{where}.{key} must be text.")
        if len(step.get("name", "")) > 22:
            raise ValueError(f"{where}.name is longer than 22 characters.")
        if "src" in step and not source_paths(step["src"]):
            raise ValueError(f"{where}.src must be a list of M2 paths.")


def check_slides(slides):
    if not isinstance(slides, list) or not slides:
        raise ValueError("The route must be a non-empty list of slides.")
    for index, item in enumerate(slides, 1):
        fields = slide_fields(item)
        slide = fields.get("slide")
        if type(slide) is not int or slide < 1:
            raise ValueError(f"Route entry {index} needs a positive slide number.")
        for key, value in fields.items():
            if key == "src":
                if not source_paths(value):
                    raise ValueError(f"Route entry {index}: src must be a list of M2 paths.")
            elif key != "slide" and (key not in (*ROUTE_TEXT, "nativeTitle") or not isinstance(value, str)):
                raise ValueError(f"Route entry {index} has an invalid field: {key}")
        if "lead" in fields and "body" in fields:
            raise ValueError(f"Route entry {index} sets both lead and body. Use one.")


def read_route(path, team):
    route = read_json(path)
    check_line(line_spec(route), sum(1 for _ in flow_indices(team)))
    slides = slide_entries(route)
    if slides is not None or not isinstance(route, dict):
        check_slides(slides)
    return route


def layout_settings(route):
    line = line_spec(route)
    overrides = [
        {key: step[key] for key in ("step", "kind", "name") if key in step}
        for step in line.get("steps", [])
        if "kind" in step or "name" in step
    ]
    return {"merge": line.get("merge"), "steps": sorted(overrides, key=lambda step: step["step"])}


def check_catalog(catalog, team, route, renderer):
    if not isinstance(catalog, dict) or catalog.get("source_sha256") != source_sha256(team):
        raise ValueError("The slide catalogue was generated from a different M2 source. Rebuild the preview and brief.")
    if catalog.get("layout") != layout_settings(route):
        raise ValueError("The line layout changed. Rebuild the full preview with these line settings and regenerate the brief.")
    if catalog.get("renderer_sha256") != renderer:
        raise ValueError("The renderer changed. Rebuild the preview and brief.")
    native = catalog.get("slides")
    if not isinstance(native, list) or not native or any(
        not isinstance(slide, dict) or slide.get("position") != index or not isinstance(slide.get("nativeTitle"), str)
        for index, slide in enumerate(native, 1)
    ):
        raise ValueError("The slide catalogue is invalid. Regenerate the brief from the full preview.")
    for entry in slide_entries(route) or []:
        fields = slide_fields(entry)
        position = fields["slide"]
        if position > len(native):
            raise ValueError(f"Route slide {position} is outside this team's range of 1 to {len(native)}.")
        title = native[position - 1]["nativeTitle"]
        if "nativeTitle" in fields and fields["nativeTitle"] != title:
            raise ValueError(f"Route slide {position} expects {fields['nativeTitle']!r}, but the preview lists {title!r}.")
