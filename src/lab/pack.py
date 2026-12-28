"""The builder's file: the market in small whole numbers, and test systems with their results.

The page trades a visitor's rules in the browser. Its engine is a copy of ours in TypeScript. The
results in `checks` come from the Python engine, and the copy must give the same ones.
"""

from __future__ import annotations

from collections import Counter
from itertools import pairwise
from zlib import crc32

import numpy as np

from lab import PERIODS, families
from lab.signals import Bench, open_bench
from showwork.engine import prepare
from showwork.factors import cast_votes
from showwork.metrics import largest_drawdown, monthly_returns
from showwork.rules import with_changes
from showwork.types import CURRENCIES, FACTORS, Result

MOST_VOTES = len(FACTORS)  # the engine reads five votes for each currency
MONTH = 21  # fixings, as in rules.toml
YEAR = 252
BALANCES = 16  # how many days of each run are written down

# Settings of the textbook signals. They are off in our system, so these are only where the
# controls start. The other settings come from rules.toml.
TEXTBOOK = {
    "average": 200,
    "breakout": 100,
    "losers": "week",
    "losersTop": 2,
    "strong": 12,
    "strongTop": 3,
    "interest": 3,
}

# Places to start from. They were written down before any of them was run here.
STARTS = (
    ("Our system", "The five factors, as we published them.", {}),
    (
        "Follow the price",
        "Three signals that buy what rises. Two must agree.",
        {"on": ["trend", "average", "breakout"]},
    ),
    (
        "High interest",
        "Buy the three highest interest rates and sell the three lowest.",
        {"on": ["interest"], "enter": 1},
    ),
    (
        "Strong and cheap",
        "Buy what rose most in a year, or what is cheap after inflation.",
        {"on": ["strong", "value"], "enter": 1},
    ),
    (
        "Recent losers",
        "Buy what fell most in a week and sell what rose most.",
        {"on": ["losers"], "enter": 1},
    ),
    ("Nothing yet", "Every signal is off. Switch on your own.", {"on": []}),
)

BIG = {"loss": 2, "jump": 6, "cap": 100, "gross": 300, "net": 300}
ALL = [*FACTORS, "average", "breakout", "losers", "strong", "interest"]
ONLY_EURO = {"out": list(CURRENCIES[1:])}

# Each changes something else, so that every rule of the engine acts in at least one of them.
CHECKS = (
    ("One vote is enough", {"enter": 1}),
    ("Three votes, closed at one", {"enter": 3, "leave": 1}),
    ("Closed only when the votes turn", {"leave": -1}),
    ("Closed late", {"enter": 1, "leave": -2}),
    ("Fast trend, wide gaps", {"trend": "1-2-3", "carry": 2, "value": 12, "valueYears": 3}),
    ("One look, early storm, soft crowd", {"trend": "12", "storm": 1.1, "crowd": 75}),
    ("Storm without interest", {"on": ["storm", "trend"], "enter": 1, "carry": 0}),
    ("Crowd alone", {"on": ["crowd"], "enter": 1, "crowd": 70}),
    ("20-day average", {"on": ["average"], "enter": 1, "average": 20}),
    # Here two prices are equal to their average, and only the order of adding decides the side.
    ("10-day average with losers", {"on": ["losers", "average"], "losers": "month"}
     | {"losersTop": 4, "average": 10, "loss": 1.2, "stop": 9.5, "jump": 4.5, "cap": 95}
     | {"gross": 125, "net": 250, "cost": 3}),
    ("200-day average", {"on": ["average"], "enter": 1}),
    ("New highs of 20 days", {"on": ["breakout"], "enter": 1, "breakout": 20}),
    ("Losers of a month, one each way", {"on": ["losers"], "enter": 1, "losers": "month"}
     | {"losersTop": 1}),
    ("Strongest of a month", {"on": ["strong"], "enter": 1, "strong": 1, "strongTop": 1}),
    ("Highest interest, one each way", {"on": ["interest"], "enter": 1, "interest": 1}),
    ("Four times the loss", {"loss": 2}),
    ("Every size limit wide open", BIG),
    ("Wide open, one vote", BIG | {"enter": 1}),
    ("Wide open average", BIG | {"on": ["average"], "enter": 1, "average": 50}),
    ("Wide open losers", BIG | {"on": ["losers"], "enter": 1, "stop": 3}),
    ("Tight stop", {"stop": 2, "enter": 1}),
    ("Far stop, small positions", {"stop": 10, "cap": 5}),
    ("Tight exposure limits", {"gross": 50, "net": 25, "enter": 1}),
    ("Double costs", {"cost": 2}),
    ("Triple costs, fast signals", {"cost": 3, "on": ["losers", "breakout"], "breakout": 20}
     | {"enter": 1}),
    ("Without the franc and the crowns", {"out": ["CHF", "SEK", "NOK"]}),
    ("Ranks among five currencies", {"on": ["strong", "interest"], "enter": 1, "strongTop": 2}
     | {"interest": 2, "out": ["EUR", "GBP", "CAD", "NOK"]}),
    ("Only the euro", ONLY_EURO | {"enter": 1}),
    ("Ranks with one currency", ONLY_EURO | {"on": ["strong"], "enter": 1}),
    ("More votes than signals", {"on": ["trend", "carry"], "enter": 5}),
    ("All ten signals", {"on": ALL, "enter": 4, "leave": 3}),
    ("All ten signals, wide open", BIG | {"on": ALL, "enter": 5, "leave": -1}),
)  # fmt: skip


def published(rules: dict) -> dict:
    """Our own settings, in the units of the page: percent, months and years."""
    sizing, limits = rules["sizing"], rules["limits"]

    def share(value: float) -> float:
        return round(value * 100, 6)

    return {
        "on": list(FACTORS),
        "trend": "-".join(str(days // MONTH) for days in rules["trend"]["lookbacks"]),
        "carry": rules["carry"]["min_gap_pct"],
        "value": share(rules["value"]["min_gap"]),
        "valueYears": rules["value"]["window"] // YEAR,
        "storm": rules["storm"]["ratio"],
        "crowd": share(rules["crowd"]["extreme_pct"]),
        **TEXTBOOK,
        "enter": rules["decision"]["enter_votes"],
        "leave": rules["decision"]["exit_votes"],
        "loss": share(sizing["planned_loss"]),
        "stop": sizing["stop_sigmas"],
        "jump": share(sizing["stress_loss"]),
        "cap": share(sizing["position_cap"]),
        "gross": share(limits["gross"]),
        "net": share(limits["net_dollar"]),
        "cost": 1,
        "out": [],
    }


# A visitor's settings, read by the Python engine


def changed_rules(rules: dict, s: dict) -> dict:
    costs = {code: bp * s["cost"] for code, bp in rules["costs"]["one_way_bp"].items()}
    return with_changes(
        rules,
        **{
            "trend.lookbacks": [int(months) * MONTH for months in s["trend"].split("-")],
            "carry.min_gap_pct": s["carry"],
            "value.min_gap": s["value"] / 100,
            "value.window": s["valueYears"] * YEAR,
            "storm.ratio": s["storm"],
            "crowd.extreme_pct": s["crowd"] / 100,
            "decision.enter_votes": s["enter"],
            "decision.exit_votes": s["leave"],
            "sizing.planned_loss": s["loss"] / 100,
            "sizing.stop_sigmas": s["stop"],
            "sizing.stress_loss": s["jump"] / 100,
            "sizing.position_cap": s["cap"] / 100,
            "limits.gross": s["gross"] / 100,
            "limits.net_dollar": s["net"] / 100,
            "costs.one_way_bp": costs,
        },
    )


def net_votes(bench: Bench, rules: dict, s: dict) -> np.ndarray:
    """One vote for each signal that is on. A currency that is left out is not ranked either."""
    market, on = bench.market, s["on"]
    price, dates = market.price, market.dates
    inside = np.array([code not in s["out"] for code in CURRENCIES])
    monthly, weekly = (families.looks(dates, every) for every in (families.MONTH, families.WEEK))

    def ranked(score, top, look):
        best = families.best_against_worst(np.where(inside, score, np.nan), top)
        return families.held(best, look)

    signals = {
        "average": lambda: families.side(price - families.trailing_mean(price, s["average"])),
        "breakout": lambda: families.breakout(price, s["breakout"], s["breakout"] // 2),
        "losers": lambda: (
            ranked(-families.change(price, 5), s["losersTop"], weekly)
            if s["losers"] == "week"
            else ranked(-families.change(price, MONTH), s["losersTop"], monthly)
        ),
        "strong": lambda: ranked(
            families.change(price, s["strong"] * MONTH), s["strongTop"], monthly
        ),
        "interest": lambda: ranked(
            families.interest_gap(market, rules["decision"]["max_stale_days"]),
            s["interest"],
            monthly,
        ),
    }
    ours = cast_votes(market, rules).vote.astype(int)
    votes = np.zeros(price.shape, dtype=int)
    for name in on:
        votes += ours[:, :, FACTORS.index(name)] if name in FACTORS else signals[name]()
    return np.where(inside, votes, 0)


def squeezed(net: np.ndarray, enter: int, leave: int) -> tuple[np.ndarray, int, int]:
    """Write up to ten votes as five or fewer, without changing one decision.

    The engine only asks if the votes pass a threshold and which currency has more of them. So
    levels that no question can tell apart become one level.
    """
    size = np.abs(net)
    turn = leave + 1 if leave >= 0 else -leave
    steps = np.array(sorted({turn, enter} | set(size[size > enter].tolist())))
    if len(steps) > MOST_VOTES:
        raise ValueError(f"These votes need {len(steps)} levels, and the engine has {MOST_VOTES}")

    def level(value):
        return np.searchsorted(steps, value, side="right")

    small = np.sign(net) * level(size)
    return small, int(level(enter)), int(level(turn) - 1 if leave >= 0 else -level(turn))


class Desk:
    """Trades settings with the published engine. Sizes are prepared again only if they change."""

    def __init__(self, rules: dict):
        self.rules = rules
        self.bench = open_bench(rules)
        self.ours = published(rules)
        self._prepared = {}

    def trade(self, changes: dict) -> dict[str, Result]:
        s = self.ours | changes
        rules = changed_rules(self.rules, s)
        net, enter, leave = net_votes(self.bench, rules, s), s["enter"], s["leave"]
        if np.abs(net).max() > MOST_VOTES:
            net, enter, leave = squeezed(net, enter, leave)
            rules = with_changes(rules, **{"decision.exit_votes": leave})
        key = str((rules["sizing"], rules["costs"]))
        if key not in self._prepared:
            self._prepared[key] = prepare(self.bench.market, rules)
        bench = Bench(rules, self.bench.market, self._prepared[key])
        return {period: bench.trade(net, period, enter_votes=enter) for period in PERIODS}


# The market in whole numbers


def as_whole(values: np.ndarray) -> tuple[int, list[int]]:
    """The fewest decimals that give back exactly the same numbers, and the whole numbers."""
    for digits in range(7):
        whole = np.rint(values * 10**digits)
        if np.array_equal(whole / 10**digits, values):
            return digits, whole.astype(int).tolist()
    raise ValueError("A quote has more than six decimals")


def steps(whole: list[int]) -> list[int]:
    """The first number, then each change."""
    return [whole[0], *(b - a for a, b in pairwise(whole))]


def quotes(price: np.ndarray) -> list[dict]:
    """The prices as the central bank wrote them: units for one euro, dollars first."""
    dollars = price[:, 0]
    columns = [dollars]
    for column in price[:, 1:].T:
        # Six digits are more than any quote has. The check below is exact.
        columns.append(np.round(dollars / column, 6))
        if not np.array_equal(dollars / columns[-1], column):
            raise ValueError("A price cannot be written as a quote without a loss")
    result = []
    for column in columns:
        digits, whole = as_whole(column)
        result.append({"digits": digits, "steps": steps(whole)})
    return result


def when_changed(values: np.ndarray, digits: int | None = None) -> dict:
    """Each row where a column changes, and its new value. A missing value is null."""
    rows, kept = [], []
    for t, value in enumerate(values.tolist()):
        value = None if value != value else value if digits is None else round(value, digits)
        if t == 0 or value != kept[-1]:
            rows.append(t)
            kept.append(value)
    return {"rows": rows, "values": kept}


def crowd_codes(bench: Bench) -> list[dict]:
    """The rank of the crowd as a whole number of weeks, with the sign of its change.

    0 means no vote is possible: no report, an old one, or a crowd that did not move.
    """
    market, rules = bench.market, bench.rules
    weeks = rules["crowd"]["history_weeks"]
    fresh = market.crowd_age <= rules["decision"]["max_stale_days"]
    rank = np.where(fresh & np.isfinite(market.crowd_change), market.crowd_history, np.nan)
    whole = np.rint(np.nan_to_num(rank) * weeks)
    if not np.array_equal(whole / weeks, np.nan_to_num(rank)):
        raise ValueError("A crowd rank is not a whole number of weeks")
    codes = (whole * np.nan_to_num(np.sign(market.crowd_change))).astype(int)
    codes[:, [CURRENCIES.index(code) for code in ("SEK", "NOK")]] = 0
    return [when_changed(column) for column in codes.T]


def market_columns(bench: Bench) -> dict:
    market, rules = bench.market, bench.rules
    fresh = (market.rate_age <= rules["decision"]["max_stale_days"]).astype(int)
    prices = market.real_rate - np.log(market.price)
    return {
        "first": market.dates[0].isoformat(),
        "gaps": [0, *((b - a).days for a, b in pairwise(market.dates))],
        "quotes": quotes(market.price),
        "usd_rate": when_changed(market.usd_rate),
        "rates": [when_changed(column) for column in market.rate.T],
        "rate_fresh": [when_changed(column) for column in fresh.T],
        "consumer_prices": [when_changed(column, 10) for column in prices.T],
        "crowd": crowd_codes(bench),
    }


def engine_rules(rules: dict) -> dict:
    """The rules that no control changes."""
    costs, sizing = rules["costs"], rules["sizing"]
    return {
        "cost_bp": [costs["one_way_bp"][code] for code in CURRENCIES],
        "early_multiplier": costs["early_multiplier"],
        "early_until": costs["early_until"].isoformat(),
        "financing_markup_pct": costs["financing_markup_pct"],
        "stress_gap": [sizing["stress_gap"][code] for code in CURRENCIES],
        "vol_half_lives": sizing["vol_half_lives"],
        "storm_short": rules["storm"]["short_window"],
        "storm_long": rules["storm"]["long_window"],
        "crowd_weeks": rules["crowd"]["history_weeks"],
        "limits": {
            key: value
            for key, value in rules["limits"].items()
            if key not in ("gross", "net_dollar")
        },
        "target_monthly": rules["target"]["monthly"],
    }


# What the Python engine made of each test system


def trades_key(result: Result) -> int:
    """One number for the whole list of trades. A different day, side or reason changes it."""
    lines = [
        ",".join(
            [
                trade.currency,
                str(trade.side),
                trade.opened.isoformat(),
                trade.closed.isoformat(),
                trade.exit_reason,
                *(day.isoformat() for day in trade.halvings),
            ]
        )
        for trade in result.trades
    ]
    return crc32("\n".join(lines).encode())


def outcome(result: Result, target: float) -> dict:
    fall, _, bottom = largest_drawdown(result.dates, result.equity)
    days = np.linspace(0, len(result.dates) - 1, BALANCES).round().astype(int).tolist()
    days = sorted({*days, result.dates.index(bottom)})
    months = monthly_returns(result.dates, result.equity)
    return {
        "total_return": round(float(result.equity[-1] / result.equity[0] - 1), 8),
        "largest_fall": round(fall, 8),
        "trades": len(result.trades),
        "wins": sum(trade.net_pnl > 0 for trade in result.trades),
        "costs": round(float(result.costs.sum()), 2),
        "months_hit": sum(value >= target for _, value in months),
        "half_size_days": int((result.size_factor[:-1] == 0.5).sum()),
        "closed_days": int((result.size_factor[:-1] == 0).sum()),
        "reasons": dict(sorted(Counter(trade.exit_reason for trade in result.trades).items())),
        "trades_key": trades_key(result),
        "average_balance": round(float(result.equity.mean()), 2),
        "days": days,
        "balances": [round(float(result.equity[i]), 2) for i in days],
    }


def systems() -> list[tuple[str, dict]]:
    return [(name, changes) for name, _, changes in STARTS] + list(CHECKS)


def check_runs(desk: Desk) -> list[dict]:
    target = desk.rules["target"]["monthly"]
    return [
        {
            "name": name,
            "settings": changes,
            **{period: outcome(result, target) for period, result in desk.trade(changes).items()},
        }
        for name, changes in systems()
    ]


def page(rules: dict) -> dict:
    desk = Desk(rules)
    rows = {period: desk.bench.rows(period) for period in PERIODS}
    return {
        "currencies": list(CURRENCIES),
        "periods": {period: [part.start, part.stop] for period, part in rows.items()},
        "ours": desk.ours,
        "starts": [
            {"name": name, "about": about, "settings": changes} for name, about, changes in STARTS
        ],
        "rules": engine_rules(rules),
        "market": market_columns(desk.bench),
        "checks": check_runs(desk),
    }
