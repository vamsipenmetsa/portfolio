import argparse
import json
from html.parser import HTMLParser
from pathlib import Path


class PageDataParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_page_data = False
        self.block_count = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            attrs = dict(attrs)
            self.in_page_data = (
                attrs.get("id") == "page-data"
                and attrs.get("type") == "application/json"
            )
            if self.in_page_data:
                self.block_count += 1

    def handle_data(self, data):
        if self.in_page_data:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_page_data = False


def main():
    cli = argparse.ArgumentParser(
        description="Extract the page-data JSON from an AI/RUN Mission HTML presentation."
    )
    cli.add_argument("html", type=Path, help="Path to the HTML presentation")
    cli.add_argument("-o", "--output", type=Path, help="Write JSON to this path instead")
    args = cli.parse_args()
    parser = PageDataParser()
    try:
        parser.feed(args.html.read_text(encoding="utf-8-sig"))
        parser.close()
        if parser.block_count != 1:
            raise ValueError(
                f"Expected one page-data JSON script, found {parser.block_count}."
            )
        raw = "".join(parser.parts).strip()
        json.loads(raw)
        output = args.output or args.html.with_suffix(".json")
        if output.resolve() == args.html.resolve():
            raise ValueError("Choose a JSON output path different from the input HTML.")
        output.write_text(raw + "\n", encoding="utf-8")
    except (OSError, ValueError) as error:
        cli.exit(1, f"Error: {error}\n")
    print(output)


if __name__ == "__main__":
    main()
