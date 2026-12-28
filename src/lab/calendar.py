"""Does the calendar help? Months, the turn of the month, and central-bank rate changes.

Every choice in capitals was fixed before we saw a result. Nothing was dropped afterwards.
"""

from __future__ import annotations

from bisect import bisect_right
from collections import Counter
from datetime import date, timedelta

import numpy as np

from afterwards.leaving_out import yearly_range
from afterwards.tuning import link
from lab import PERIODS
from lab.signals import Bench, facts, open_bench
from showwork.evidence import block_bootstrap
from showwork.metrics import FIXINGS_A_YEAR, yearly_return
from showwork.study import period_dates
from showwork.types import CURRENCIES, Market, Result

INTERESTING = 0.05  # a p-value below this looks interesting on its own
FIRST_DAYS = 3  # the turn is the last fixing of a month and this many of the next one
BEFORE = 10  # fixings before the file shows a new rate. The announcement falls in here
AHEAD = (1, 5, 20)  # fixings after it
NEWS_BLOCK = 20  # as long as the longest look ahead, because those windows overlap
WAIT = 5  # decisions without a new position: the one that first sees the new rate and four more
SMALLEST = 0.04  # points. The Australian series has crumbs up to 0.004, real changes start at 0.05
# The file has no yen rate up to these days, so the first number after them is not news.
YEN_GAP_ENDS = (date(2006, 3, 8), date(2016, 9, 20))


# The calendar: known years ahead, so using it is not looking ahead.


def easter(year: int) -> date:
    """Easter Sunday in the Gregorian calendar."""
    a, (b, c) = year % 19, divmod(year, 100)
    d, e = divmod(b, 4)
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    m = (a + 11 * h) // 319
    r = (2 * e + 2 * i - k - h + m + 32) % 7
    month = (h - m + r + 90) // 25
    return date(year, month, (h - m + r + month + 19) % 32)


def is_open(day: date) -> bool:
    """The ECB fixes rates on weekdays, except on six closing days it publishes in advance."""
    holidays = {(1, 1), (5, 1), (12, 25), (12, 26)}
    around = {easter(day.year) + timedelta(days=n) for n in (-2, 1)}  # Good Friday, Easter Monday
    return day.weekday() < 5 and (day.month, day.day) not in holidays and day not in around


def open_days(first: date, last: date) -> list[date]:
    days = (first + timedelta(days=n) for n in range((last - first).days + 1))
    return [day for day in days if is_open(day)]


def turn_calendar(first: date, last: date) -> dict[date, bool]:
    """Every open day, and whether it is the last of its month or one of the first three."""
    whole = open_days(first.replace(day=1), last + timedelta(days=45))
    months = [(day.year, day.month) for day in whole]
    turn = {}
    for i, day in enumerate(whole[:-1]):
        early = i < FIRST_DAYS or months[i - FIRST_DAYS] != months[i]
        turn[day] = early or months[i + 1] != months[i]
    return turn


def turn_days(dates) -> np.ndarray:
    """True for a fixing whose move, from the fixing before it, belongs to the turn."""
    turn = turn_calendar(dates[0], dates[-1])
    return np.array([turn.get(day, False) for day in dates])


def turn_votes(dates) -> np.ndarray:
    """One vote to buy all nine when the fixing after the next one belongs to the turn.

    An order given at one fixing is filled at the next, and earns from the one after that. So
    the vote starts two fixings before the last of the month and stops at the second of the next.
    """
    turn = turn_calendar(dates[0], dates[-1])
    ahead = sorted(turn)
    vote = [turn[ahead[bisect_right(ahead, day) + 1]] for day in dates]
    return np.repeat(np.array(vote, dtype=int)[:, None], len(CURRENCIES), axis=1)


# Seasons.


def monthly_moves(market: Market, start: date, end: date) -> np.ndarray:
    """Moves against the dollar [years, 12, currencies], from month end to month end.

    A month the file does not finish has no move.
    """
    last = {(day.year, day.month): t for t, day in enumerate(market.dates)}
    moves = np.full((end.year - start.year + 1, 12, len(CURRENCIES)), np.nan)
    for (year, month), t in last.items():
        before = last.get((year - (month == 1), (month - 2) % 12 + 1))
        after = market.dates[t] + timedelta(days=1)
        finished = open_days(after, after + timedelta(days=10))[0].month != month
        if start.year <= year <= end.year and before is not None and finished:
            moves[year - start.year, month - 1] = market.price[t] / market.price[before] - 1
    return moves


def _strength(total, squares, n):
    """The t-value of an average, from the sum, the sum of squares and the count."""
    share = np.minimum(total**2 / squares, n * (1 - 1e-12))
    return np.sign(total) * np.sqrt(share * (n - 1) / (n - share))


def by_luck(moves: np.ndarray, rules: dict) -> tuple[np.ndarray, np.ndarray]:
    """The t-value of every pair, and the same after flipping whole months at random.

    A flip turns all nine moves of one month around together. So the currencies stay linked,
    and no month has a direction of its own.
    """
    settings = rules["evidence"]
    rng = np.random.default_rng(settings["seed"])
    n = np.isfinite(moves).sum(axis=0)
    filled = np.nan_to_num(moves)
    squares = (filled**2).sum(axis=0)
    signs = rng.choice([-1.0, 1.0], size=(settings["bootstrap_draws"], *moves.shape[:2]))
    flipped = np.einsum("dym,ymc->dmc", signs, filled)
    return _strength(filled.sum(axis=0), squares, n), _strength(flipped, squares, n)


def p_values(real: np.ndarray, flipped: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Each pair on its own, and against the largest of all pairs in every shuffle."""
    size = np.abs(flipped)
    enough = np.abs(real) - 1e-9
    largest = size.reshape(len(size), -1).max(axis=1)[:, None, None]
    alone = (1 + (size >= enough).sum(axis=0)) / (len(size) + 1)
    return alone, (1 + (largest >= enough).sum(axis=0)) / (len(size) + 1)


def looks_interesting(flipped: np.ndarray) -> np.ndarray:
    """Which pairs of each shuffle would have looked interesting on their own."""
    size = np.abs(flipped)
    return size > np.quantile(size, 1 - INTERESTING, axis=0)


def _season_cells(moves, alone, together):
    average = np.nanmean(moves, axis=0)
    return {
        (m, c): {
            "average": round(float(average[m, c]), 5),
            "up": int((moves[:, m, c] > 0).sum()),
            "years": int(np.isfinite(moves[:, m, c]).sum()),
            "p": round(float(alone[m, c]), 4),
            "p_all": round(float(together[m, c]), 4),
        }
        for m in range(12)
        for c in range(len(CURRENCIES))
    }


def seasons(bench: Bench) -> dict:
    moves, chance, cells, alone = {}, {}, {}, {}
    for period in PERIODS:
        start, end = period_dates(bench.rules, period)
        moves[period] = monthly_moves(bench.market, start, end)
        real, chance[period] = by_luck(moves[period], bench.rules)
        alone[period], together = p_values(real, chance[period])
        cells[period] = _season_cells(moves[period], alone[period], together)

    average = {period: np.nanmean(moves[period], axis=0) for period in PERIODS}
    side = np.sign(average["development"])
    found = {period: alone[period] < INTERESTING for period in PERIODS}
    picked = found["development"]
    lucky = looks_interesting(chance["development"]).sum(axis=(1, 2))
    stays = (looks_interesting(chance["final"]) & (np.sign(chance["final"]) == side))[:, picked]
    kept = picked & (np.sign(average["final"]) == side)
    stayed = int((kept & found["final"]).sum())
    month, column = np.unravel_index(np.abs(average["development"]).argmax(), side.shape)
    return {
        "looks": int(side.size),
        "shuffles": bench.rules["evidence"]["bootstrap_draws"],
        "cells": [
            {
                "currency": CURRENCIES[c],
                "month": m + 1,
                **{period: cells[period][m, c] for period in PERIODS},
            }
            for m, c in cells["development"]
        ],
        "strongest": {"currency": CURRENCIES[column], "month": int(month) + 1},
        "interesting": int(picked.sum()),
        "interesting_by_luck": round(side.size * INTERESTING, 1),
        # How often luck alone gives at least as many. Currencies move together, so it is common.
        "luck_gives_as_many": round(float((lucky >= picked.sum()).mean()), 3),
        "after_correction": sum(
            cell["p_all"] < INTERESTING for cell in cells["development"].values()
        ),
        "kept_sign": int(kept.sum()),
        "stayed": stayed,
        "stayed_by_luck": round(float(stays.sum(axis=1).mean()), 2),
        "luck_keeps_as_many": round(float((stays.sum(axis=1) >= stayed).mean()), 3),
        "link": round(link(average["development"].ravel(), average["final"].ravel()), 3),
    }


# Averages of some days only, with a range that keeps nearby days together.


def redrawn_sums(columns: np.ndarray, rules: dict, block: int) -> np.ndarray:
    """Column sums after redrawing the days in blocks, [draws, columns].

    The method of `showwork.evidence.block_bootstrap`, which gives only the ends of the range.
    """
    settings = rules["evidence"]
    rng = np.random.default_rng(settings["seed"])
    days, draws = len(columns), settings["bootstrap_draws"]
    running = np.cumsum(np.vstack((np.zeros((1, columns.shape[1])), columns, columns)), axis=0)
    total = np.zeros((draws, columns.shape[1]))
    left = np.full(draws, days)
    while left.any():
        start = rng.integers(days, size=draws)
        length = np.minimum(rng.geometric(1 / block, size=draws), left)
        total += running[start + length] - running[start]
        left -= length
    return total


def _range(values: np.ndarray) -> dict:
    low, high = np.percentile(values, [2.5, 97.5])
    return {"low": round(float(low), 6), "high": round(float(high), 6)}


# The turn of the month.


def basket_moves(price: np.ndarray) -> np.ndarray:
    """The average move of all nine currencies into each fixing."""
    moves = np.zeros(len(price))
    moves[1:] = (price[1:] / price[:-1] - 1).mean(axis=1)
    return moves


def turn_gap(moves: np.ndarray, turn: np.ndarray, rules: dict) -> dict:
    """The average move on turn days, on all other days, and the difference."""
    table = np.column_stack((moves * turn, turn, moves * ~turn, ~turn)).astype(float)
    sums = redrawn_sums(table, rules, rules["evidence"]["bootstrap_block"])
    on, other = moves[turn].mean(), moves[~turn].mean()
    return {
        "turn_days": int(turn.sum()),
        "days": len(turn),
        "turn": round(float(on), 6),
        "other": round(float(other), 6),
        "gap": round(float(on - other), 6),
        **_range(sums[:, 0] / sums[:, 1] - sums[:, 2] / sums[:, 3]),
    }


def equal_basket(bench: Bench) -> tuple[np.ndarray, np.ndarray]:
    """Hold one ninth in each currency over the turn. Daily returns before and after costs."""
    market, data = bench.market, bench.prepared
    turn = turn_days(market.dates)
    before = basket_moves(market.price) * turn
    interest = np.zeros(len(turn))
    interest[1:] = (np.array(data.long_carry) / market.price[:-1]).mean(axis=1)
    # Bought at the fixing before the first turn move, sold at the fixing of the last one.
    trades = np.append(turn[1:] != turn[:-1], False)
    fee = (np.array(data.fee) / market.price).mean(axis=1)
    return before, before + interest * turn - fee * trades


def turn_of_month(bench: Bench) -> dict:
    turn, moves = turn_days(bench.market.dates), basket_moves(bench.market.price)
    before, after = equal_basket(bench)
    votes = turn_votes(bench.market.dates)
    found = {}
    for period in PERIODS:
        rows = bench.rows(period)
        result = bench.trade(votes, period)
        held = Counter(trade.currency for trade in result.trades)
        found[period] = {
            **turn_gap(moves[rows], turn[rows], bench.rules),
            "trade": {
                **facts(result),
                "held": [[code, held[code]] for code in CURRENCIES if held[code]],
            },
            "basket": {
                "yearly_before_costs": round(yearly_return(before[rows]), 5),
                **yearly_range(after[rows], bench.rules),
            },
        }
    return {"first_days": FIRST_DAYS, **found}


# Rate news.


def rate_changes(market: Market, rules: dict) -> tuple[np.ndarray, np.ndarray]:
    """Points by which each rate, and the dollar rate, changed when a fixing first saw it.

    A first value, a crumb from rounding and a number that ends a gap are not changes.
    """
    dates = market.dates
    rates = np.column_stack((market.usd_rate, market.rate))
    change = np.zeros_like(rates)
    change[1:] = np.nan_to_num(np.diff(rates, axis=0))
    change[np.abs(change) < SMALLEST] = 0
    old = market.rate_age[:-1] > rules["decision"]["max_stale_days"]
    change[1:, 1:][old] = 0
    yen = 1 + CURRENCIES.index("JPY")
    for gap_end in YEN_GAP_ENDS:
        first = bisect_right(dates, gap_end + timedelta(days=1))
        if first < len(dates):  # the first fixing that sees the day after the gap
            change[first, yen] = 0
    return change[:, 1:], change[:, 0]


def news_moves(market: Market, change: np.ndarray, rows: slice, rules: dict) -> dict:
    """Average moves around a rise and a cut against the dollar rate, for whole windows only."""
    price, days = market.price, np.arange(rows.start, rows.stop - max(AHEAD))
    windows = {
        f"before_{BEFORE}": price[days - 1] / price[days - 1 - BEFORE] - 1,
        "day": price[days] / price[days - 1] - 1,
        **{f"after_{h}": price[days + h] / price[days] - 1 for h in AHEAD},
    }
    found = {}
    for name, side in (("rise", 1), ("cut", -1)):
        event = np.sign(np.round(change[days], 6)) == side
        table = [event.sum(axis=1), *((move * event).sum(axis=1) for move in windows.values())]
        sums = redrawn_sums(np.column_stack(table).astype(float), rules, NEWS_BLOCK)
        found[name] = {
            "events": int(event.sum()),
            "days": int(event.any(axis=1).sum()),
            "moves": {
                window: {
                    "average": round(float(move[event].mean()), 6) + 0.0,  # never -0.0
                    **_range(sums[:, i] / sums[:, 0]),
                }
                for i, (window, move) in enumerate(windows.items(), start=1)
            },
        }
    return found


def quiet_days(own: np.ndarray, usd: np.ndarray, wait: int = WAIT) -> np.ndarray:
    """True for `wait` decisions, from the first that sees a new own rate or dollar rate."""
    news = (own != 0) | (usd != 0)[:, None]
    quiet = news.copy()
    for later in range(1, wait):
        quiet[later:] |= news[:-later]
    return quiet


def no_new(net: np.ndarray, quiet: np.ndarray) -> np.ndarray:
    """One vote holds a position but cannot open one, because we open at two."""
    return np.where(quiet, np.clip(net, -1, 1), net)


def closed_too(net: np.ndarray, quiet: np.ndarray) -> np.ndarray:
    return np.where(quiet, 0, net)


def difference(arm: Result, ours: Result, rules: dict) -> dict:
    """The arm's daily return minus ours, as a yearly average with its range."""
    daily = arm.returns - ours.returns
    low, high, _ = block_bootstrap(daily, rules)
    return {
        "yearly": round(yearly_return(daily), 5),
        "low": round(float(low[0]) * FIXINGS_A_YEAR, 5),
        "high": round(float(high[0]) * FIXINGS_A_YEAR, 5),
    }


def rate_news(bench: Bench) -> dict:
    market, rules = bench.market, bench.rules
    own, usd = rate_changes(market, rules)
    against_dollar = own - usd[:, None]
    quiet = quiet_days(own, usd)
    arms = {"no_new": no_new(bench.net, quiet), "closed_too": closed_too(bench.net, quiet)}
    enter = rules["decision"]["enter_votes"]
    row_of = {day: t for t, day in enumerate(market.dates)}
    found = {}
    for period in PERIODS:
        rows = bench.rows(period)
        ours = bench.trade(bench.net, period, enter_votes=enter)
        results = {name: bench.trade(net, period, enter_votes=enter) for name, net in arms.items()}
        ordered = [
            quiet[row_of[trade.opened] - 1, CURRENCIES.index(trade.currency)]
            for trade in ours.trades
        ]
        found[period] = {
            "own_changes": int((own[rows] != 0).sum()),
            "dollar_changes": int((usd[rows] != 0).sum()),
            **news_moves(market, against_dollar, rows, rules),
            "quiet_share": round(float(quiet[rows].mean()), 4),
            "opened_on_quiet_days": int(sum(ordered)),
            "arms": {
                "ours": facts(ours),
                **{
                    name: {**facts(result), "difference": difference(result, ours, rules)}
                    for name, result in results.items()
                },
            },
        }
    return {"before": BEFORE, "ahead": list(AHEAD), "wait": WAIT, **found}


def page(rules: dict) -> dict:
    bench = open_bench(rules)
    return {
        "periods": {
            period: [day.isoformat() for day in period_dates(rules, period)] for period in PERIODS
        },
        "seasons": seasons(bench),
        "turn": turn_of_month(bench),
        "news": rate_news(bench),
    }
