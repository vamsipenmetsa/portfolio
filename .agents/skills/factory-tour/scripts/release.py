"""Publish a candidate after its browser, fact and independent review reports pass."""

import argparse
import os
from pathlib import Path
from shutil import copymode
from tempfile import TemporaryDirectory

from tour_data import embedded, flatten, norm, read_json, resolve, sha256, source_sha256


def matching_report(directory, name, digest):
    path = directory / name
    if not path.is_file():
        raise ValueError(f"{name} is pending. Complete that check before release.")
    report = read_json(path)
    if not isinstance(report, dict) or report.get("candidate_sha256") != digest:
        raise ValueError(f"{name} belongs to a different candidate. Verify this HTML before release.")
    return report


def reviewed_claims(facts, review, source):
    expected = {claim["id"]: claim for claim in facts["claims"] if claim["status"] == "review"}
    verdicts = review.get("verdicts")
    if not isinstance(verdicts, list):
        raise ValueError("factcheck-review.json needs a verdicts array.")

    results = {}
    for item in verdicts:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str):
            raise ValueError("Every review verdict needs a claim ID.")
        key = item["id"]
        if key not in expected or key in results:
            raise ValueError(f"Unknown or duplicate review claim ID {key}.")
        claim = expected[key]
        verdict, reason = item.get("verdict"), item.get("reason")
        if verdict not in ("supported", "distorted", "unsupported") or not isinstance(reason, str) or not reason.strip():
            raise ValueError(f"Claim {key} needs a verdict and a short reason.")
        if verdict != "supported" and claim["where"] != "note":
            raise ValueError(f"Claim {key} ({claim['where']}) is {verdict}: {reason}")
        if verdict == "supported":
            if item.get("classification") == "ui-label" and claim["where"] in ("card", "pin"):
                results[key] = item
                continue
            citation, quote = item.get("src"), item.get("quote")
            if not isinstance(citation, str) or not isinstance(quote, str) or not norm(quote):
                raise ValueError(f"Supported claim {key} needs an M2 path and a short quote.")
            if not any(norm(quote) in norm(value) for node in resolve(source, citation) for _, value in flatten(node)):
                raise ValueError(f"The quote for claim {key} was not found at {citation}.")
        results[key] = item
    missing = expected.keys() - results.keys()
    if missing:
        raise ValueError(f"The independent review is missing verdicts for {', '.join(sorted(missing))}.")
    return [(claim, results[key]) for key, claim in expected.items()]


def review_markdown(digest, results):
    lines = ["# Independent fact review", "", f"Candidate SHA-256: `{digest}`", ""]
    for claim, item in results:
        status = item["verdict"]
        if claim["where"] == "note" and status != "supported":
            status = f"warning · {status}"
        lines.append(f"- `{claim['id']}` · Slide {claim['slide']} · {claim['where']} · {status} — {item['reason']}")
        if item.get("src") and item.get("quote"):
            lines.append(f"  - `{item['src']}` — “{item['quote']}”")
    if not results:
        lines.append("The review had no wording claims to assess.")
    return "\n".join(lines) + "\n"


def publish(data, destination, *, replace=False, unique=False):
    destination.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as staging:
        pending = Path(staging) / "tour.html"
        pending.write_bytes(data)
        if replace:
            if destination.is_file():
                copymode(destination, pending)
            pending.replace(destination)
            return destination

        output = destination
        suffix = 2
        while True:
            try:
                os.link(pending, output)
                return output
            except FileExistsError:
                if not unique:
                    raise ValueError(f"{output} already exists. Choose another path or request an update.")
                output = destination.with_name(f"{destination.stem}-{suffix}{destination.suffix}")
                suffix += 1


def release(directory, destination, *, replace=False, unique=False):
    candidate = directory / "candidate.html"
    if destination.suffix.lower() not in {".html", ".htm"}:
        raise ValueError("Use an HTML output filename.")
    if destination.resolve() in {candidate.resolve(), (directory / "preview.html").resolve()}:
        raise ValueError("Choose a release path separate from the candidate and preview.")
    data = candidate.read_bytes()
    digest = sha256(data)
    browser = matching_report(directory, "browser.json", digest)
    if browser.get("errors") != [] or not isinstance(browser.get("slides"), list) or not browser["slides"]:
        raise ValueError("The candidate needs a passing browser check.")
    facts = matching_report(directory, "factcheck.json", digest)
    if facts.get("errors") != [] or not isinstance(facts.get("claims"), list):
        raise ValueError("The candidate needs a passing deterministic fact check.")
    review = matching_report(directory, "factcheck-review.json", digest)
    try:
        brand = embedded(data.decode("utf-8"), "tour-brand")
    except ValueError:
        brand = None
    if brand and (brand.get("client") or {}).get("status") != "approved":
        raise ValueError(f"The {brand['client'].get('name')} brand book is a draft. Show its brand board, approve it "
                         "(brand.py approve), rebuild the candidate and verify it again.")
    source = read_json(directory / "team.json")
    if source_sha256(source) != source_sha256(embedded(data.decode("utf-8"), "team-data")):
        raise ValueError("The run's team.json differs from the source embedded in the candidate.")
    results = reviewed_claims(facts, review, source)
    (directory / "factcheck-review.md").write_text(review_markdown(digest, results), encoding="utf-8")
    return publish(data, destination, replace=replace, unique=unique)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("run", type=Path, help="Run directory containing candidate.html, team.json and check reports")
    cli.add_argument("destination", type=Path, help="Presenter's HTML destination")
    collision = cli.add_mutually_exclusive_group()
    collision.add_argument("--unique", action="store_true", help="Choose a free numbered sibling for a default path")
    collision.add_argument("--replace", action="store_true", help="Replace an existing file for a requested update")
    args = cli.parse_args()
    try:
        output = release(args.run, args.destination, replace=args.replace, unique=args.unique)
    except (KeyError, OSError, ValueError) as error:
        cli.exit(1, f"Release pending: {error}\n")
    print(output)


if __name__ == "__main__":
    main()
