"""Did an old decision use a number from the future? Scramble the future and look.

At each cut date, every number not yet published by our records is replaced by a random one. The
scrambled files go through the real loader, the real votes and the real engine. No decision
or balance up to the cut may change. The repository's own data is only read.

The same test then runs on two planted cheats, to show that it can fail.
"""

from __future__ import annotations

import csv
import json
from bisect import bisect_left
from collections.abc import Callable
from concurrent.futures import ProcessPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from showwork.data import CPI, DEPOSIT, POLICY, POSITIONS, PRICES, load_market
from showwork.engine import prepare, run
from showwork.factors import cast_votes
from showwork.rules import ROOT, fingerprint
from showwork.study import period_dates, total_return
from showwork.types import CURRENCIES, Market, Result, Votes

SEED = 20261228
EVERY = 25  # cut at every 25th fixing of both periods
CHEATS = (1, 2)  # how many fixings early each planted cheat reads its votes
DAILY_MOVE = 0.004  # a little calmer than the real euro, so 20 years of it fit on one chart
SHOWN = "EUR"  # the one price drawn on the page
PERIODS = ("development", "final")

Rows = list[dict[str, str]]


def cut_days(dates: tuple[date, ...], start: date) -> list[int]:
    """The rows to cut at. The last two are left out, because no decision comes after them."""
    return list(range(bisect_left(dates, start), len(dates) - 2, EVERY))


def month_number(day: date) -> int:
    return day.year * 12 + day.month


# Each function below replaces, in one file, what was not yet public at the cut.


def scramble_prices(rows: Rows, cut: date, rng: np.random.Generator) -> int:
    """After the cut, each price takes random daily steps from its last public value."""
    level: dict[str, float] = {}
    replaced = 0
    for row in sorted(rows, key=lambda row: row["Date"]):
        for code, text in row.items():
            if code in ("Date", "") or text in ("", "N/A"):
                continue
            if row["Date"] <= cut.isoformat():
                level[code] = float(text)
                continue
            level[code] = level.get(code, float(text)) * np.exp(rng.normal(0, DAILY_MOVE))
            row[code] = f"{level[code]:.6g}"
            replaced += 1
    return replaced


def scramble_rates(rows: Rows, cut: date, rng: np.random.Generator) -> int:
    """The system may use a rate from the next day, so the cut day's own rate goes too."""
    replaced = 0
    for row in rows:
        if row["date"] < cut.isoformat():
            continue
        for name, text in row.items():
            if name != "date" and text:
                row[name] = f"{rng.uniform(-1, 8):.2f}"
                replaced += 1
    return replaced


def scramble_consumer_prices(
    rows: Rows, cut: date, rng: np.random.Generator, lag_months: int
) -> int:
    """A month's figures are public from the last day of the month `lag_months` later."""
    finished = month_number(cut + timedelta(days=1)) - 1  # the last month that is over
    replaced = 0
    for row in rows:
        if month_number(date.fromisoformat(row["month"] + "-01")) + lag_months <= finished:
            continue
        for name, text in row.items():
            if name != "month" and text:
                row[name] = f"{rng.uniform(60, 160):.3f}"
                replaced += 1
    return replaced


def scramble_positions(rows: Rows, cut: date, rng: np.random.Generator) -> int:
    replaced = 0
    for row in rows:
        if row["first_usable_ecb_fixing"] <= cut.isoformat():
            continue
        contracts = int(rng.integers(10_000, 300_000))
        row["open_interest"] = str(contracts)
        sides = ("noncomm_long", "noncomm_short", "comm_long", "comm_short")
        for name in sides:
            row[name] = str(rng.integers(0, contracts // 2))
        replaced += 1 + len(sides)
    return replaced


def scrambled_copy(source: Path, target: Path, cut: date, rules: dict) -> int:
    """Write a copy of the data folder with a random future. Returns how many numbers changed."""
    rng = np.random.default_rng([SEED, cut.toordinal()])
    lag = rules["value"]["cpi_lag_months"]
    scramblers: dict[str, Callable[[Rows], int]] = {
        PRICES: lambda rows: scramble_prices(rows, cut, rng),
        POLICY: lambda rows: scramble_rates(rows, cut, rng),
        DEPOSIT: lambda rows: scramble_rates(rows, cut, rng),
        CPI: lambda rows: scramble_consumer_prices(rows, cut, rng, lag),
        POSITIONS: lambda rows: scramble_positions(rows, cut, rng),
    }
    (target / "raw").mkdir(parents=True)
    manifest = {}
    replaced = 0
    for name, scramble in scramblers.items():
        with (source / "raw" / name).open(encoding="utf-8", newline="") as file:
            reader = csv.DictReader(file)
            rows = list(reader)
        replaced += scramble(rows)
        copy = target / "raw" / name
        with copy.open("w", encoding="utf-8", newline="") as file:
            writer = csv.DictWriter(file, reader.fieldnames)
            writer.writeheader()
            writer.writerows(rows)
        manifest[name] = {"sha256": fingerprint(copy)}
    (target / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return replaced


def read_ahead(votes: Votes, fixings: int) -> Votes:
    """The planted cheat: each day uses the votes of a later day. 0 is the honest system."""
    early = np.zeros_like(votes.vote)
    early[: len(early) - fixings] = votes.vote[fixings:]
    return Votes(early, votes.reading)


def trade(market: Market, rules: dict) -> dict[int, list[Result]]:
    """Both periods for the honest system (0) and for each cheat."""
    votes, prepared = cast_votes(market, rules), prepare(market, rules)
    return {
        fixings: [
            run(
                market,
                read_ahead(votes, fixings),
                rules,
                *period_dates(rules, period),
                keep_decisions=True,
                prepared=prepared,
            )
            for period in PERIODS
        ]
        for fixings in (0, *CHEATS)
    }


def count_changes(real: list[Result], scrambled: list[Result], cut: date) -> dict[str, int]:
    """Compare every decision (votes, action, order, size) and every balance up to the cut.

    Later actions are counted too. They should change, or the scramble did nothing.
    """
    names = ("decisions", "balances", "later")
    counts = {name: 0 for each in names for name in (each, f"{each}_changed")}
    for one, two in zip(real, scrambled, strict=True):
        for a, b in zip(one.decisions, two.decisions, strict=True):
            if a.day <= cut:
                counts["decisions"] += 1
                counts["decisions_changed"] += a != b
            else:
                counts["later"] += 1
                counts["later_changed"] += a.action != b.action
        for day, a, b in zip(one.dates, one.equity, two.equity, strict=True):
            if day <= cut:
                counts["balances"] += 1
                counts["balances_changed"] += bool(a != b)
    return counts


_real: dict[int, list[Result]] = {}  # each worker keeps the results on the real data


def start_worker(rules: dict) -> None:
    _real.update(trade(load_market(rules, final=True), rules))


def try_cut(cut: date, rules: dict) -> tuple[dict, Market]:
    """Scramble everything after one cut, trade again and count what changed before it."""
    with TemporaryDirectory() as folder:
        copy = Path(folder) / "data"
        replaced = scrambled_copy(ROOT / "data", copy, cut, rules)
        market = load_market(rules, final=True, folder=copy)
    changes = {
        fixings: count_changes(_real[fixings], again, cut)
        for fixings, again in trade(market, rules).items()
    }
    row = {
        "date": cut.isoformat(),
        "replaced": replaced,
        **changes[0],
        "cheats_changed": [changes[fixings]["decisions_changed"] for fixings in CHEATS],
    }
    return row, market


def drawn_cut(cut: date, rules: dict) -> dict:
    """One cut, with the made-up price at each later cut, for the page's chart."""
    row, market = try_cut(cut, rules)
    start = rules["periods"]["development_start"]
    later = [i for i in cut_days(market.dates, start) if market.dates[i] > cut]
    return {**row, "path": market.price[later, CURRENCIES.index(SHOWN)].round(3).tolist()}


def stop_if_peeked(cuts: list[dict]) -> None:
    broken = [cut["date"] for cut in cuts if cut["decisions_changed"] or cut["balances_changed"]]
    if broken:
        raise RuntimeError(f"the future changed the past at these cuts: {', '.join(broken)}")


def page(rules: dict) -> dict:
    """What peeking.json holds. Stops with an error if an earlier decision or balance changed."""
    start_worker(rules)
    market = load_market(rules, final=True)
    rows = cut_days(market.dates, rules["periods"]["development_start"])
    days = [market.dates[i] for i in rows]
    with ProcessPoolExecutor(initializer=start_worker, initargs=(rules,)) as pool:
        cuts = list(pool.map(drawn_cut, days, [rules] * len(days)))
    for cut in cuts:
        print(
            f"{cut['date']}: {cut['decisions_changed']} of {cut['decisions']:,} earlier decisions "
            f"changed, {cut['later_changed']:,} of {cut['later']:,} later actions. "
            f"Planted cheats: {cut['cheats_changed']}"
        )
    stop_if_peeked(cuts)

    def returns(fixings: int) -> dict[str, float]:
        pairs = zip(PERIODS, _real[fixings], strict=True)
        return {period: round(total_return(result), 6) for period, result in pairs}

    return {
        "seed": SEED,
        "currency": SHOWN,
        "prices": market.price[rows, CURRENCIES.index(SHOWN)].round(3).tolist(),
        "cuts": cuts,
        "honest": returns(0),
        "cheats": [
            {
                "fixings": fixings,
                "reach": fixings * len(CURRENCIES),  # only the last days before a cut can change
                "caught": sum(cut["cheats_changed"][k] > 0 for cut in cuts),
                **returns(fixings),
            }
            for k, fixings in enumerate(CHEATS)
        ],
    }
