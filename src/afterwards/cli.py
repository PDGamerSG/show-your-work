"""The command `afterwards`: writes the page's files that were added after the final test."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable

from afterwards import LABEL
from afterwards.backing import backers
from showwork.export import WEB_DATA, write_json
from showwork.freeze import check
from showwork.rules import ROOT, load_rules
from showwork.study import Replay, replay_period

PERIODS = ("development", "final")

# One line for each file: its name, and the function that fills it from one replay.
FILES: dict[str, Callable[[Replay, dict], object]] = {
    "backers": backers,
}


def write(names: list[str], periods: tuple[str, ...] = PERIODS) -> None:
    check(ROOT)  # stop if a rule, a data file or the engine has changed since the freeze
    rules = load_rules()
    for period in periods:
        replay = replay_period(rules, period)
        for name in names:
            path = WEB_DATA / period / f"{name}.json"
            write_json(path, {"label": LABEL, **FILES[name](replay, rules)})
            print(f"Wrote {path.relative_to(ROOT)}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="afterwards", description=__doc__)
    parser.add_argument("names", nargs="*", metavar="name", help=", ".join(FILES) or "none yet")
    names = parser.parse_args().names or list(FILES)
    unknown = sorted(set(names) - set(FILES))
    try:
        if unknown:
            raise LookupError(f"no such file: {', '.join(unknown)}. Choose from {', '.join(FILES)}")
        write(names)
    except (OSError, ValueError, LookupError, RuntimeError) as error:
        sys.exit(f"Stopped: {error}")
