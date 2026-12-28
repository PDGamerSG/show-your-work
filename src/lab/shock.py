"""Take the positions of any past day, move the prices, and count the damage.

The page works the sums out in the browser. This file gives it the positions after every fixing,
real price moves to start from, and how often a move of each size happened. `checks` holds cases
worked out here with the frozen ladder, and the page's tests must get the same answers.

The clock matters. Prices move between fixings. A stop or a loss limit is seen at the first fixing
after the move, and its order fills one fixing later. So nothing can protect the first move, and
the second move still hits what is about to be closed.

Interest and trading costs are left out. Votes stay as they were on the chosen day.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

from lab import PERIODS
from showwork.concentration import all_jump_loss, held_books
from showwork.engine import STARTING_EQUITY
from showwork.export import rounded
from showwork.risk import Ladder
from showwork.study import Replay, replay_period
from showwork.types import CURRENCIES, Gate, Order

SPANS = (1, 5)  # fixings
CHECKS = 16  # for each period
FALLS = (0.05, 0.09, 0.14, 0.22)  # the last checks lose this much, to reach the larger limits
KEEP, CLOSE, HALVE, KEEP_HALF = range(4)  # what is already ordered for a position


@dataclass(frozen=True)
class Day:
    """The account after one fixing. Every array has one entry for each currency."""

    balance: float
    peak: float
    month_start: float  # the balance that the month's loss counts from
    factor: float  # 1 for full size, 0.5 after a fall of 6%
    weight: np.ndarray  # signed share of the balance
    stop: np.ndarray  # the price move that reaches the stop
    order: np.ndarray
    opening: np.ndarray  # ordered for the next fixing, signed share of the balance
    distance: np.ndarray  # from a new position's entry to its stop
    new_month: tuple[bool, bool]  # does each of the next two fixings start a month?


def next_weekday(day: date) -> date:
    return day + timedelta(days={4: 3, 5: 2}.get(day.weekday(), 1))


def after(day: Day, first: np.ndarray, second: np.ndarray, limits: dict) -> list[dict]:
    """What two price moves in a row do, one entry for each fixing."""
    ladder = Ladder(day.peak, day.peak, day.factor)
    balance, month_start, month_closed = day.balance, day.month_start, False
    value = day.weight * balance
    stop = day.stop.copy()
    order = day.order.copy()
    small = (order == HALVE) | (order == KEEP_HALF)
    steps = []
    for step, move in enumerate((first, second)):
        change = value * move
        before, balance = balance, balance + change.sum()

        # Orders from the fixing before fill now, after the move.
        value = value + change
        value[order == CLOSE] = 0
        value[order == HALVE] *= 0.5
        room = np.where(value != 0, (1 + stop) / (1 + move) - 1, 0)
        if step == 0:
            new = day.opening != 0
            value[new] = (day.opening * day.balance * (1 + move))[new]
            room[new] = (-np.sign(day.opening) * day.distance)[new]
            small[new] = day.factor < 1
        stop = room

        if day.new_month[step]:
            month_start, month_closed = before, False
        month_closed |= balance <= month_start * (1 - limits["monthly_loss"])
        old = ladder.factor
        gate = ladder.step(step, balance, limits)
        halve = old == 1 and ladder.factor == 0.5
        past = (value != 0) & (np.sign(value) * stop >= 0)
        order = np.where(past, CLOSE, KEEP)
        if gate != Gate.OK:
            order[:] = CLOSE
        elif halve:
            order[(order == KEEP) & ~small] = HALVE
            small |= order == HALVE
        order[value == 0] = KEEP
        steps.append(
            {
                "balance": balance,
                "change": change,
                "past": past,
                "order": order,
                "daily": balance <= before * (1 - limits["daily_loss"]),
                "monthly": month_closed,
                "halve": balance <= ladder.high * (1 - limits["halve_drawdown"]),
                "flat": balance <= ladder.high * (1 - limits["flat_drawdown"]),
                "retire": balance <= ladder.high * (1 - limits["retire_drawdown"]),
            }
        )
    return steps


# The positions on file


def month_starts(dates, equity) -> np.ndarray:
    """The balance before each month's first fixing, as the engine counts it."""
    starts = np.empty(len(dates))
    for i, day in enumerate(dates):
        if i == 0:
            starts[i] = STARTING_EQUITY
        elif (day.year, day.month) != (dates[i - 1].year, dates[i - 1].month):
            starts[i] = equity[i - 1]
        else:
            starts[i] = starts[i - 1]
    return starts


def peaks(replay: Replay, limits: dict) -> np.ndarray:
    """The highest balance so far. Stops if the account was ever paused, because the page does not
    carry the weeks after a pause."""
    result = replay.result
    ladder = Ladder(STARTING_EQUITY, STARTING_EQUITY)
    for t, (balance, factor) in enumerate(zip(result.equity, result.size_factor, strict=True)):
        if ladder.step(t, balance, limits) != Gate.OK or ladder.factor != factor:
            raise RuntimeError(f"The {replay.period} account was paused. Shock cannot show that.")
    highest = np.maximum(np.maximum.accumulate(result.equity), STARTING_EQUITY)
    if (
        result.equity <= month_starts(result.dates, result.equity) * (1 - limits["monthly_loss"])
    ).any():
        raise RuntimeError(f"A month closed early in {replay.period}. Shock cannot show that.")
    return highest


def days(replay: Replay, limits: dict) -> list[Day]:
    """Every fixing of a period, rebuilt from the published trades and decisions."""
    market, result = replay.market, replay.result
    books, owner = held_books(market, result)
    first = market.dates.index(result.dates[0])
    row = {day: i for i, day in enumerate(result.dates)}
    shape = books.shape
    order, opening, distance = np.zeros(shape, int), np.zeros(shape), np.zeros(shape)
    for d in result.decisions:
        i, j = row[d.day], CURRENCIES.index(d.currency)
        if d.order == Order.OPEN:
            opening[i, j], distance[i, j] = d.weight, d.planned_loss / abs(d.weight)
        if books[i, j]:
            # An order to open on the other side also closes what is held.
            if d.order in (Order.CLOSE, Order.OPEN):
                order[i, j] = CLOSE
            elif d.order == Order.RESIZE:
                order[i, j] = HALVE

    stop = np.zeros(shape)
    for i, j in zip(*np.nonzero(books), strict=True):
        trade = result.trades[owner[i, j]]
        away = trade.planned_loss / (trade.units * trade.entry)
        line = trade.entry * (1 - trade.side * away)
        stop[i, j] = line / market.price[first + i, j] - 1
        opened = row[trade.opened]
        small = result.size_factor[opened - 1] < 1 or any(
            h <= result.dates[i] for h in trade.halvings
        )
        if small and order[i, j] == KEEP:
            order[i, j] = KEEP_HALF

    peak = peaks(replay, limits)
    month_start = month_starts(result.dates, result.equity)
    dates = list(result.dates)
    while len(dates) < len(result.dates) + 2:
        dates.append(next_weekday(dates[-1]))
    return [
        Day(
            float(result.equity[i]),
            float(peak[i]),
            float(month_start[i]),
            float(result.size_factor[i]),
            books[i],
            stop[i],
            order[i],
            opening[i],
            distance[i],
            (dates[i].month != dates[i + 1].month, dates[i + 1].month != dates[i + 2].month),
        )
        for i in range(len(result.dates))
    ]


def positions(account: list[Day]) -> dict:
    """Only what was open, one after another. `count` says how many belong to each day."""
    weight = np.array([day.weight for day in account])
    opening = np.array([day.opening for day in account])
    i, j = np.nonzero(weight)
    a, b = np.nonzero(opening)
    return {
        "count": np.count_nonzero(weight, axis=1).tolist(),
        "held": {
            "currency": j.tolist(),
            "weight": rounded(weight[i, j], 6),
            "stop": rounded(np.array([day.stop for day in account])[i, j], 5),
            "order": np.array([day.order for day in account])[i, j].tolist(),
        },
        "opening": {
            "day": a.tolist(),
            "currency": b.tolist(),
            "weight": rounded(opening[a, b], 6),
            "distance": rounded(np.array([day.distance for day in account])[a, b], 5),
        },
    }


# Real price moves


def real_moves(dates, price: np.ndarray) -> list[dict]:
    """The rule: of every move over one fixing and over five, the largest up and the largest down
    for the dollar, and the largest either way for each currency. The dollar's move is the plain
    average of all nine currencies, turned round."""
    found = []
    for span in SPANS:
        moves = price[span:] / price[:-span] - 1
        average = moves.mean(axis=1)
        picks = [("USD", "up", np.argmin(average)), ("USD", "down", np.argmax(average))]
        for j, currency in enumerate(CURRENCIES):
            i = int(np.argmax(np.abs(moves[:, j])))
            picks.append((currency, "up" if moves[i, j] > 0 else "down", i))
        for currency, way, i in picks:
            found.append(
                {
                    "id": f"{currency.lower()}-{way}-{span}"
                    if currency == "USD"
                    else f"{currency.lower()}-{span}",
                    "currency": currency,
                    "fixings": span,
                    "start": dates[i].isoformat(),
                    "end": dates[i + span].isoformat(),
                    "moves": rounded(moves[i], 6),
                }
            )
    return found


def history(dates, price: np.ndarray) -> dict:
    """The size of every one-fixing move since 1999, small to large, in thousandths of a percent."""
    moves = price[1:] / price[:-1] - 1
    table = np.column_stack([moves.mean(axis=1), moves])
    sizes = np.sort(np.rint(np.abs(table) * 1e5).astype(int), axis=0)
    return {
        "start": dates[0].isoformat(),
        "end": dates[-1].isoformat(),
        "days": len(moves),
        "sizes": {c: sizes[:, k].tolist() for k, c in enumerate(("USD", *CURRENCIES))},
    }


# Cases for the page's tests


def checks(account: list[Day], shocks: list[dict], rules: dict) -> list[dict]:
    """Random days and moves, from small to very large, so every limit is reached somewhere."""
    rng = np.random.default_rng(rules["evidence"]["seed"])
    full = [i for i, day in enumerate(account[:-2]) if np.count_nonzero(day.weight) >= 2]
    halves = [i for i in full if (account[i].order == HALVE).any()]
    turning = [i for i in full if account[i].opening.any() and (account[i].order == CLOSE).any()]
    cases = []
    for n in range(CHECKS):
        pool = halves if n == 0 and halves else turning if n < 4 else full
        i = int(rng.choice(pool))
        if n >= CHECKS - len(FALLS):
            # Against every position, just far enough to lose this much.
            i = int(rng.choice([k for k in full if np.abs(account[k].weight).sum() > 0.8]))
            weight = account[i].weight
            first = -np.sign(weight) * FALLS[n - CHECKS] / np.abs(weight).sum()
        elif n % 2:
            first = np.array(shocks[int(rng.integers(len(shocks)))]["moves"])
        else:
            # Against every position, by up to a quarter of the price.
            first = -np.sign(account[i].weight) * rng.uniform(0, 0.03 * (n + 1) / 2, 9)
        first = np.round(first, 4)
        second = first * (1, 1, -1, 0)[n % 4]  # again, turned round, or nothing more
        cases.append(
            {
                "day": i,
                "first": first.tolist(),
                "second": (second + 0.0).tolist(),
                "steps": [
                    {
                        "balance": round(float(step["balance"]), 2),
                        "past": np.flatnonzero(step["past"]).tolist(),
                        "order": step["order"].tolist(),
                        "reached": [
                            name
                            for name in ("daily", "monthly", "halve", "flat", "retire")
                            if step[name]
                        ],
                    }
                    for step in after(account[i], first, second, rules["limits"])
                ],
            }
        )
    return cases


def period_facts(replay: Replay, shocks: list[dict], rules: dict) -> dict:
    account = days(replay, rules["limits"])
    weight = np.array([day.weight for day in account])
    jumps = all_jump_loss(weight, rules["sizing"]["stress_gap"])
    return {
        "dates": [day.isoformat() for day in replay.result.dates],
        "balance": rounded([day.balance for day in account], 2),
        **positions(account),
        "picks": {
            "fullest": int(np.argmax(np.abs(weight).sum(axis=1))),
            "dollars": int(np.argmax(np.abs(weight.sum(axis=1)))),
            "jumps": int(np.argmax(jumps)),
        },
        "checks": checks(account, shocks, rules),
    }


def page(rules: dict) -> dict:
    replays = {period: replay_period(rules, period) for period in PERIODS}
    market = replays["final"].market  # it holds every fixing since 1999
    shocks = real_moves(market.dates, market.price)
    limits = rules["limits"]
    return {
        "currencies": list(CURRENCIES),
        "gaps": [rules["sizing"]["stress_gap"][c] for c in CURRENCIES],
        "limits": {
            name: limits[f"{name}_{kind}"]
            for name, kind in (
                ("daily", "loss"),
                ("monthly", "loss"),
                ("halve", "drawdown"),
                ("flat", "drawdown"),
                ("retire", "drawdown"),
            )
        },
        "flat_days": limits["flat_days"],
        "cooloff_days": limits["cooloff_days"],
        "start_balance": STARTING_EQUITY,
        "history": history(market.dates, market.price),
        "shocks": shocks,
        "periods": {
            period: period_facts(replay, shocks, rules) for period, replay in replays.items()
        },
    }
