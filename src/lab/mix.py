"""Does it help to run several systems side by side, and can the past say how to split the money?

Everything in this docstring was decided before any mix was computed.

The systems. Our published one, one for each textbook family, the two learned rules, always buy,
always sell, and cash. The list of a family in `families.py` goes from its fastest setting to its
slowest. We take the middle one, or the earlier of two middles. The results of those rules were
already in the Lab chapter, so the choice looks at the place in the list and at nothing else. The
family of mixes is left out, because it is made of the others.

Each system runs in an account of its own, with the engine's sizes, stop, costs and limits. An
account that reaches the overall loss limit stops for good, and its money then waits in cash.

A mix splits the money at the start. At the end of each month it moves money between the accounts
until the split is right again, or it never does. Moving money is free here. In one joint account,
a buy in one system and a sell in another would cancel out and save costs. That is left out.

The ways to split use the 14 systems and leave cash out, so that a smaller fall comes from mixing
and not from holding cash. "Best" means the highest total return, except for the fitted split. That
one has the highest average weekly return for its swings, with no part below zero. Each way is
fitted on practice once, or again every January on all earlier years. In 2005 there are no earlier
years, so the parts are equal.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date

import numpy as np

from lab import PERIODS
from lab.families import FAMILIES, Rule, single_rules
from lab.learned import learned_rules
from lab.signals import Bench, open_bench
from showwork.evidence import DAYS_PER_YEAR, block_bootstrap
from showwork.factors import cast_votes
from showwork.metrics import weekly_rows
from showwork.types import CURRENCIES

WEEKS_A_YEAR = 52
RANDOM = 1000
FIVE = 5
SHORT = {
    "average": "Average",
    "cross": "Crossing",
    "breakout": "New highs",
    "dips": "Dips",
    "reversal": "Losers",
    "strong": "Strongest",
    "interest": "Interest",
    "cheap": "Cheapest",
    "dual": "Strong and rising",
}


@dataclass(frozen=True)
class System:
    id: str
    name: str
    about: str
    net: np.ndarray
    enter_votes: int = 1


def middle(rules: Sequence[Rule]) -> Rule:
    """The middle of a list, or the earlier of two middles."""
    return rules[(len(rules) - 1) // 2]


def systems(bench: Bench) -> list[System]:
    """The accounts, in the order of the page. Cash is the last one."""
    market = bench.market
    singles = single_rules(market, bench.rules["decision"]["max_stale_days"])
    found = [System("ours", "Our system", "Five factors vote, as published", bench.net, 2)]
    for family, short in SHORT.items():
        rule = middle([rule for rule in singles if rule.family == family])
        found.append(System(family, short, rule.name, rule.signal))
    learned, _ = learned_rules(market, cast_votes(market, bench.rules))
    for kind, rule in zip(("votes", "readings"), learned, strict=True):
        found.append(System(f"learned_{kind}", f"Learned, {kind}", rule.name, rule.signal))
    everything = np.ones((len(market.dates), len(CURRENCIES)), dtype=int)
    return [
        *found,
        System("buy", "Always buy", "All nine currencies, all the time", everything),
        System("sell", "Always sell", "All nine currencies, all the time", -everything),
        System("cash", "Cash", "No trades. Every result here is above cash", 0 * everything),
    ]


# One table of balances for each period


@dataclass(frozen=True)
class Table:
    """Daily balances of every account, as a multiple of its start: [days, systems]."""

    dates: tuple[date, ...]
    balance: np.ndarray

    @property
    def days(self) -> int:
        return len(self.dates)

    def last_rows(self, unit) -> list[int]:
        """The last row of each month, year or other unit."""
        units = [unit(day) for day in self.dates]
        return [i for i in range(self.days) if i + 1 == self.days or units[i] != units[i + 1]]

    @property
    def months(self) -> list[int]:
        return self.last_rows(lambda day: (day.year, day.month))

    @property
    def years(self) -> list[int]:
        return self.last_rows(lambda day: day.year)

    @property
    def weeks(self) -> list[int]:
        return weekly_rows(self.dates)

    @property
    def weekly(self) -> np.ndarray:
        return steps(self.balance, self.weeks)

    @property
    def kept(self) -> list[int]:
        """The rows that the page gets: the start, and each week's and each month's end."""
        return sorted({0, *self.weeks, *self.months})


def steps(balance: np.ndarray, rows: Sequence[int]) -> np.ndarray:
    """The returns between these rows. The first one is measured from the start."""
    ends = balance[list(rows)]
    before = np.concatenate((balance[:1], ends[:-1]))
    return ends / before - 1


def balances(bench: Bench, listed: Sequence[System]) -> dict[str, Table]:
    tables = {}
    for period in PERIODS:
        runs = [bench.trade(s.net, period, enter_votes=s.enter_votes) for s in listed]
        equity = np.column_stack([run.equity / run.equity[0] for run in runs])
        tables[period] = Table(runs[0].dates, equity)
    return tables


# Mixing

Parts = np.ndarray | dict[int, np.ndarray]  # one split, or one for each year


def mixed(table: Table, parts: Parts, *, monthly: bool = True) -> np.ndarray:
    """The balance of a mix: [days], or [days, splits] for a table of splits [splits, systems].

    Money moves at the close of a month's last day. A new split for a year starts at the close
    of the year before.
    """
    by_year = parts if isinstance(parts, dict) else None
    ends = table.months if monthly else table.years if by_year else [table.days - 1]
    first = by_year[table.dates[0].year] if by_year else parts
    result = np.empty((table.days, *np.shape(first)[:-1]))
    base, start = np.ones(result.shape[1:]), 0
    result[0] = base
    for end in ends:
        if end == start:
            continue
        split = by_year[table.dates[end].year] if by_year else parts
        growth = table.balance[start + 1 : end + 1] / table.balance[start]
        result[start + 1 : end + 1] = base * (growth @ np.transpose(split))
        base, start = result[end], end
    return result


def numbers(table: Table, balance: np.ndarray) -> dict:
    """The page's four numbers, and the largest fall with every day in view."""
    weekly = steps(balance, table.weeks)
    yearly = steps(balance, table.years)
    worst = int(np.argmin(yearly))
    return {
        "total": round(float(balance[-1] - 1), 5),
        "swing": round(float(swing(weekly)), 5),
        "fall": round(float(largest_fall(balance[table.kept])), 5),
        "daily_fall": round(float(largest_fall(balance)), 5),
        "worst_year": [table.dates[table.years[worst]].year, round(float(yearly[worst]), 5)],
        "score": round(float(score(weekly)), 4),
    }


def swing(weekly: np.ndarray) -> np.ndarray:
    return weekly.std(axis=0, ddof=1) * np.sqrt(WEEKS_A_YEAR)


def score(weekly: np.ndarray) -> np.ndarray:
    """The average return of a year for each point of yearly swing. 0 for an account that rests."""
    size = np.asarray(swing(weekly))
    yearly = weekly.mean(axis=0) * WEEKS_A_YEAR
    return np.divide(yearly, size, out=np.zeros_like(size), where=size > 1e-12)


def largest_fall(balance: np.ndarray) -> np.ndarray:
    return (balance / np.maximum.accumulate(balance, axis=0)).min(axis=0) - 1


# Ways to split. Each reads weekly returns [weeks, 14] and gives 14 parts that add up to 1.


def equal(weekly: np.ndarray) -> np.ndarray:
    return np.full(weekly.shape[1], 1 / weekly.shape[1])


def calm(weekly: np.ndarray) -> np.ndarray:
    """One part divided by the swing. An account that never moved gets nothing."""
    size = swing(weekly)
    parts = np.divide(1, size, out=np.zeros_like(size), where=size > 1e-12)
    return parts / parts.sum()


def best(weekly: np.ndarray, count: int = 1) -> np.ndarray:
    """Equal parts in the systems with the highest total return. The earlier one wins a draw."""
    order = np.argsort(-np.prod(1 + weekly, axis=0), kind="stable")
    parts = np.zeros(weekly.shape[1])
    parts[order[:count]] = 1 / count
    return parts


def fitted(weekly: np.ndarray) -> np.ndarray:
    """The highest average return for the swings, with no part below zero.

    Least squares of the number 1 on the returns, with weights of zero or more, finds this split up
    to its size. If no system made money, every weight is zero and the money stays in cash.
    """
    size = np.sqrt((weekly**2).sum(axis=0))
    scaled = np.divide(weekly, size, out=np.zeros_like(weekly), where=size > 0)
    links, pull = scaled.T @ scaled, scaled.sum(axis=0)
    weights = np.zeros(len(size))
    for _ in range(20_000):
        before = weights.copy()
        for i in np.flatnonzero(size):
            weights[i] = max(0.0, weights[i] + pull[i] - links[i] @ weights)
        if np.abs(weights - before).max() <= 1e-10 * max(1.0, weights.max()):
            break
    else:
        raise RuntimeError("The fitted split did not settle")
    parts = np.divide(weights, size, out=np.zeros_like(size), where=size > 0)
    return parts / parts.sum() if parts.sum() > 0 else parts


WAYS = (
    ("equal", "Equal parts", "The same part for each of the 14 systems", equal),
    ("calm", "Less for wilder ones", "One part divided by the system's swing in practice", calm),
    ("best", "Best one", "Everything in the system that made most in practice", best),
    (
        "five",
        "Best five",
        "A fifth each for the five that made most in practice",
        lambda weekly: best(weekly, FIVE),
    ),
    (
        "fitted",
        "Best split",
        "The split with the highest return for its swing in practice",
        fitted,
    ),
)


def with_cash(parts: np.ndarray) -> np.ndarray:
    """Add the last account. It takes whatever the systems do not use."""
    return np.append(parts, 1 - parts.sum())


def every_january(tables: dict[str, Table], way) -> dict[int, np.ndarray]:
    """The split of each year, fitted on the weeks that ended in earlier years."""
    weekly = np.vstack([table.weekly[:, :-1] for table in tables.values()])
    ended = np.array([table.dates[row].year for table in tables.values() for row in table.weeks])
    years = sorted({day.year for table in tables.values() for day in table.dates})
    return {
        year: with_cash(way(weekly[ended < year]) if year > years[0] else equal(weekly))
        for year in years
    }


def ways(tables: dict[str, Table]) -> list[dict]:
    practice = tables["development"].weekly[:, :-1]

    def results(parts):
        return {name: numbers(table, mixed(table, parts)) for name, table in tables.items()}

    alone = np.eye(practice.shape[1] + 1)[0]
    rows = [
        {
            "id": "ours",
            "name": "Our system alone",
            "about": "The published system, with all the money",
            "parts": alone.tolist(),
            "results": results(alone),
        }
    ]
    for key, name, about, way in WAYS:
        parts = with_cash(way(practice))
        found = {"id": key, "name": name, "about": about, "parts": tidy(parts)}
        found["results"] = results(parts)
        if key != "equal":
            yearly = every_january(tables, way)
            found["yearly"] = {str(year): tidy(split) for year, split in yearly.items()}
            found["yearly_results"] = results(yearly)
        rows.append(found)
    return rows


def tidy(values: np.ndarray, digits: int = 5) -> list[float]:
    return [round(float(value), digits) + 0.0 for value in values]


# What the page says about mixing


def links(weekly: np.ndarray) -> list[list[float | None]]:
    """The correlation of weekly returns for each pair. Nothing for an account that never moved."""
    with np.errstate(invalid="ignore", divide="ignore"):
        table = np.corrcoef(weekly, rowvar=False)
    return [[round(float(v), 2) + 0.0 if np.isfinite(v) else None for v in row] for row in table]


def effect(table: Table, rules: dict) -> dict:
    """Equal parts against its own members, our system alone, and our system with some cash."""
    members = table.balance[:, :-1]
    together = mixed(table, with_cash(equal(members)))
    ours = members[:, 0]
    pairs = np.corrcoef(table.weekly[:, :-1], rowvar=False)
    # The part of our system that swings as much as equal parts do. The rest is in cash.
    part = min(1.0, float(swing(steps(together, table.weeks)) / swing(steps(ours, table.weeks))))
    twin = np.zeros(table.balance.shape[1])
    twin[0], twin[-1] = part, 1 - part
    days = range(table.days)
    gap = (steps(together, days) - steps(ours, days))[1:]
    low, high, _ = block_bootstrap(gap, rules)
    return {
        "member_swing": round(float(swing(table.weekly[:, :-1]).mean()), 5),
        "member_fall": round(float(largest_fall(members[table.kept]).mean()), 5),
        "member_total": round(float(members[-1].mean() - 1), 5),
        "deeper": int(
            np.sum(largest_fall(members[table.kept]) < largest_fall(together[table.kept]))
        ),
        "link": round(float(pairs[np.triu_indices(len(pairs), 1)].mean()), 3),
        "twin": {"part": round(part, 4), **numbers(table, mixed(table, twin))},
        "gap": {
            "yearly": round(float(gap.mean()) * DAYS_PER_YEAR, 5),
            "low": round(float(low[0]) * DAYS_PER_YEAR, 5),
            "high": round(float(high[0]) * DAYS_PER_YEAR, 5),
        },
    }


def random_splits(count: int, size: int, seed: int) -> np.ndarray:
    """Every split of the money is equally likely."""
    return np.random.default_rng(seed).dirichlet(np.ones(size), count)


def against_random(tables: dict[str, Table], parts: np.ndarray, seed: int) -> dict:
    """How many random splits does one split beat, by return for the swing and by return?

    Both are needed. Below zero, a wilder split has the better return for its swing.
    """
    drawn = random_splits(RANDOM, len(parts) - 1, seed)
    drawn = np.column_stack((drawn, np.zeros(RANDOM)))
    found: dict = {"count": RANDOM}
    for period, table in tables.items():
        balance = mixed(table, np.vstack((parts, drawn)))
        scores, totals = score(steps(balance, table.weeks)), balance[-1] - 1
        found[period] = {
            "totals": tidy(totals[1:], 4),
            "beats": int(np.sum(scores[0] > scores[1:])),
            "beats_total": int(np.sum(totals[0] > totals[1:])),
            "middle_total": round(float(np.median(totals[1:])), 5),
        }
    return found


def build(bench: Bench) -> dict:
    listed = systems(bench)
    tables = balances(bench, listed)
    rows = ways(tables)
    split = with_cash(fitted(tables["development"].weekly[:, :-1]))
    limit = bench.rules["limits"]["retire_drawdown"]
    closed = {period: largest_fall(table.balance) <= -limit for period, table in tables.items()}
    return {
        "loss_limit": limit,
        "systems": [
            {
                "id": system.id,
                "name": system.name,
                "about": system.about,
                "idea": FAMILIES[system.id][1] if system.id in FAMILIES else None,
                "closed": [bool(closed[period][i]) for period in PERIODS],
            }
            for i, system in enumerate(listed)
        ],
        "periods": {
            period: {
                "dates": [table.dates[row].isoformat() for row in table.kept],
                "week_ends": [int(row in set(table.weeks)) for row in table.kept],
                # Millionths of the start, one list for each system.
                "balance": np.rint(table.balance[table.kept].T * 1e6).astype(int).tolist(),
            }
            for period, table in tables.items()
        },
        "ways": rows,
        "links": {period: links(table.weekly) for period, table in tables.items()},
        "effect": {period: effect(table, bench.rules) for period, table in tables.items()},
        "random": against_random(tables, split, bench.rules["evidence"]["seed"]),
    }


def page(rules: dict) -> dict:
    return build(open_bench(rules))
