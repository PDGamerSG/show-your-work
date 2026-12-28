"""The command `lab`: writes the files behind the Lab chapter and the dashboard.

`lab doctor` checks the setup. `lab rule my_rule.py` tests a rule that you wrote.
"""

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
# The same for the dashboard at web/dashboard/.
DASHBOARD = ("board", "blotter", "pack", "shock", "mix")
FILES = (*TESTS, *DASHBOARD)


def write(names: list[str]) -> None:
    check(ROOT)  # stop if a rule, a data file or the engine has changed since the freeze
    rules = load_rules()
    for name in names:
        path = WEB_DATA / "lab" / f"{name}.json"
        write_json(path, {"label": LABEL, **import_module(f"lab.{name}").page(rules)})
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
