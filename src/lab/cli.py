"""The command `lab`: writes the files behind the Lab chapter of the page."""

from __future__ import annotations

import argparse
import sys
from importlib import import_module

from lab import LABEL
from showwork.export import WEB_DATA, write_json
from showwork.freeze import check
from showwork.rules import ROOT, load_rules

# Each is a module in this folder with a function `page(rules)`. It fills lab/<name>.json.
TESTS = ("textbook", "selling", "calendar", "desk", "news", "ready")


def write(names: list[str]) -> None:
    check(ROOT)  # stop if a rule, a data file or the engine has changed since the freeze
    rules = load_rules()
    for name in names:
        path = WEB_DATA / "lab" / f"{name}.json"
        write_json(path, {"label": LABEL, **import_module(f"lab.{name}").page(rules)})
        print(f"Wrote {path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="lab", description=__doc__)
    parser.add_argument("names", nargs="*", metavar="name", help=", ".join((*TESTS, "doctor")))
    names = parser.parse_args().names or list(TESTS)
    try:
        if names == ["doctor"]:
            sys.exit(import_module("lab.doctor").main())
        unknown = sorted(set(names) - set(TESTS))
        if unknown:
            raise LookupError(f"no such test: {', '.join(unknown)}. Choose from {', '.join(TESTS)}")
        write(names)
    except (OSError, ValueError, LookupError, RuntimeError) as error:
        sys.exit(f"Stopped: {error}")
