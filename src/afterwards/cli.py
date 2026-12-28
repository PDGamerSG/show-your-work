"""The command `afterwards`: writes the page's files that were added after the final test.

`afterwards try decision.enter_votes=3` is different: it writes nothing and prints a comparison.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable
from pathlib import Path

from afterwards import LABEL, peeking, receipt, teams, tuning, your_trade
from afterwards.backing import backers
from afterwards.calls import calls
from afterwards.choosing import choosing
from afterwards.crashes import crashes
from afterwards.entries import entries
from afterwards.fire_drill import fire_drill
from afterwards.known_factors import known_factors
from afterwards.late import late
from afterwards.leaving_out import leaving_out
from afterwards.limits import limits
from afterwards.noticing import noticing
from afterwards.past_prices import past_prices
from afterwards.real_order import real_order
from afterwards.refused import refused
from afterwards.rules_off import rules_off
from afterwards.same_money import same_money
from afterwards.waiting import waiting
from afterwards.whatif import try_changes
from afterwards.worse_fills import worse_fills
from showwork.export import WEB_DATA, write_json
from showwork.freeze import check
from showwork.rules import ROOT, load_rules
from showwork.study import Replay, replay_period

PERIODS = ("development", "final")

# One line for each file: its name, and the function that fills it from one replay.
FILES: dict[str, Callable[[Replay, dict], object]] = {
    "backers": backers,
    "calls": calls,
    "choosing": choosing,
    "crashes": crashes,
    "entries": entries,
    "fire_drill": fire_drill,
    "known_factors": known_factors,
    "limits": limits,
    "late": late,
    "leaving_out": leaving_out,
    "noticing": noticing,
    "rules_off": rules_off,
    "same_money": same_money,
    "real_order": real_order,
    "refused": refused,
    "waiting": waiting,
    "worse_fills": worse_fills,
}

# The same for a file that covers both periods. Its function reads the raw data itself.
SHARED: dict[str, Callable[[dict], object]] = {
    "past_prices": past_prices,
    "peeking": peeking.page,
    "receipt": receipt.page,
    "teams": teams.page,
    "tuning": tuning.build,
    "your_trade": your_trade.page,
}


def save(path: Path, content: dict) -> None:
    write_json(path, {"label": LABEL, **content})
    print(f"Wrote {path.relative_to(ROOT)}")


def write(names: list[str], periods: tuple[str, ...] = PERIODS) -> None:
    check(ROOT)  # stop if a rule, a data file or the engine has changed since the freeze
    rules = load_rules()
    for name in names:
        if name in SHARED:
            save(WEB_DATA / f"{name}.json", SHARED[name](rules))
    per_period = [name for name in names if name in FILES]
    for period in periods if per_period else ():
        replay = replay_period(rules, period)
        for name in per_period:
            save(WEB_DATA / period / f"{name}.json", FILES[name](replay, rules))


def main() -> None:
    known = [*SHARED, *FILES]
    parser = argparse.ArgumentParser(
        prog="afterwards",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("names", nargs="*", metavar="name", help=", ".join(known))
    names = parser.parse_args().names or known
    try:
        if names[0] == "try":
            print(try_changes(names[1:]))
            return
        unknown = sorted(set(names) - set(known))
        if unknown:
            raise LookupError(f"no such file: {', '.join(unknown)}. Choose from {', '.join(known)}")
        write(names)
    except (OSError, ValueError, LookupError, RuntimeError) as error:
        sys.exit(f"Stopped: {error}")
