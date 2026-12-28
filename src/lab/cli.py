"""The command `lab`: writes the files behind the Lab chapter and the dashboard.

`lab doctor` checks the setup. `lab rule my_rule.py` tests a rule that you wrote.
"""

from __future__ import annotations

import argparse
import json
import sys
from importlib import import_module

from lab import LABEL, PERIODS
from showwork.export import WEB_DATA, write_json
from showwork.freeze import check
from showwork.rules import ROOT, load_rules

# Each is a module in this folder with a function `page(rules)`. It fills lab/<name>.json.
TESTS = ("textbook", "selling", "calendar", "desk", "news", "ready")
# The same for the dashboard at web/dashboard/.
DASHBOARD = ("board", "blotter", "pack", "shock", "mix")
FILES = (*TESTS, *DASHBOARD)
# These views show one period at a time, so each period has a file of its own: lab/board/final.json
BY_PERIOD = ("board", "blotter", "shock")


def one_period(content: dict, period: str) -> dict:
    """The same content without the other period."""
    if "periods" in content:
        return {**content, "periods": {period: content["periods"][period]}}
    return {name: value for name, value in content.items() if name == period or name not in PERIODS}


def saved(name: str) -> dict:
    """What is on file, with both periods back together."""
    folder = WEB_DATA / "lab"
    if name not in BY_PERIOD:
        return json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))
    first, second = (
        json.loads((folder / name / f"{period}.json").read_text(encoding="utf-8"))
        for period in PERIODS
    )
    if "periods" in first:
        return {**first, "periods": first["periods"] | second["periods"]}
    return first | second


def write(names: list[str]) -> None:
    check(ROOT)  # stop if a rule, a data file or the engine has changed since the freeze
    rules = load_rules()
    for name in names:
        content = {"label": LABEL, **import_module(f"lab.{name}").page(rules)}
        parts = {f"{name}.json": content}
        if name in BY_PERIOD:
            parts = {f"{name}/{period}.json": one_period(content, period) for period in PERIODS}
        for file, part in parts.items():
            path = WEB_DATA / "lab" / file
            write_json(path, part)
            print(f"Wrote {path.relative_to(ROOT)}")


def main() -> None:
    if sys.argv[1:2] == ["rule"]:  # it has options of its own, such as --final
        sys.exit(import_module("lab.kit").main(sys.argv[2:]))
    parser = argparse.ArgumentParser(
        prog="lab",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "names", nargs="*", metavar="name", help=", ".join((*FILES, "doctor", "rule"))
    )
    names = parser.parse_args().names or list(FILES)
    try:
        if names == ["doctor"]:
            sys.exit(import_module("lab.doctor").main())
        unknown = sorted(set(names) - set(FILES))
        if unknown:
            raise LookupError(f"no such file: {', '.join(unknown)}. Choose from {', '.join(FILES)}")
        write(names)
    except (OSError, ValueError, LookupError, RuntimeError) as error:
        sys.exit(f"Stopped: {error}")
