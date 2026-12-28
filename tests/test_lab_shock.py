import json
from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from lab import LABEL
from lab.shock import CLOSE, HALVE, KEEP, Day, after, days, history, page, real_moves
from showwork.concentration import held_books
from showwork.engine import run
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import CURRENCIES, Gate, Order, Votes

RULES = load_rules()
LIMITS = RULES["limits"]
SAVED = json.loads((WEB_DATA / "lab" / "shock.json").read_text(encoding="utf-8"))
PERIODS = ("development", "final")


@pytest.fixture(scope="module")
def replays():
    return {period: replay_period(RULES, period) for period in PERIODS}


@pytest.fixture(scope="module")
def accounts(replays):
    return {period: days(replay, LIMITS) for period, replay in replays.items()}


def published(period, name):
    return json.loads((WEB_DATA / period / f"{name}.json").read_text(encoding="utf-8"))


def spread(**values):
    return np.array([values.get(c, 0.0) for c in CURRENCIES])


def a_day(**changes):
    blank = np.zeros(9)
    day = Day(1e6, 1e6, 1e6, 1.0, blank, blank, blank.astype(int), blank, blank, (False, False))
    return replace(day, **changes)


# Small cases worked by hand


def test_a_stop_is_seen_at_one_fixing_and_the_next_move_still_hits_it():
    day = a_day(weight=spread(EUR=0.2), stop=spread(EUR=-0.04))
    first, second = after(day, spread(EUR=-0.05), spread(EUR=-0.05), LIMITS)
    assert first["balance"] == pytest.approx(990_000)  # 200,000 falls to 190,000
    assert first["past"].tolist() == [True] + [False] * 8
    assert first["order"][0] == CLOSE
    assert second["balance"] == pytest.approx(980_500)  # 190,000 falls to 180,500
    assert not second["past"].any()  # it was closed there


def test_a_position_bought_after_the_move_only_takes_the_second_one():
    day = a_day(opening=spread(JPY=-0.1), distance=spread(JPY=0.03))
    first, second = after(day, spread(JPY=0.1), spread(JPY=0.1), LIMITS)
    assert first["balance"] == 1e6
    # 100,000 ordered, worth 110,000 at the fill, and it then loses a tenth of that.
    assert second["balance"] == pytest.approx(989_000)
    assert second["past"][1]


def test_each_limit_is_reached_exactly_on_its_line():
    whole = a_day(weight=spread(EUR=1.0), stop=spread(EUR=-0.9))
    for loss, reached in (
        (0.0149, ""),
        (0.015, "daily"),
        (0.04, "daily monthly"),
        (0.06, "daily monthly halve"),
        (0.12, "daily monthly halve flat"),
        (0.20, "daily monthly halve flat retire"),
    ):
        step = after(whole, spread(EUR=-loss - 1e-12 * (loss > 0.0149)), spread(), LIMITS)[0]
        names = [n for n in ("daily", "monthly", "halve", "flat", "retire") if step[n]]
        assert " ".join(names) == reached
        assert step["order"][0] == (CLOSE if loss >= 0.12 else HALVE if loss == 0.06 else KEEP)


def test_a_half_size_position_is_not_cut_again_and_a_new_month_starts_its_own_count():
    half = a_day(weight=spread(EUR=1.0), stop=spread(EUR=-0.9), factor=0.5, balance=9.3e5)
    assert after(half, spread(EUR=-0.01), spread(), LIMITS)[0]["order"][0] == KEEP
    late = a_day(weight=spread(EUR=1.0), month_start=1.03e6, balance=1e6)
    assert after(late, spread(EUR=-0.02), spread(), LIMITS)[0]["monthly"]
    fresh = replace(late, new_month=(True, False))
    assert not after(fresh, spread(EUR=-0.02), spread(), LIMITS)[0]["monthly"]


def test_the_largest_moves_are_found_by_the_stated_rule():
    price = np.ones((8, 9))
    price[3:, 0] = 1.2  # the euro jumps by itself
    price[5:, 1:] = 0.9  # everything else falls
    dates = [date(2020, 1, day) for day in range(1, 9)]
    moves = {m["id"]: m for m in real_moves(dates, price)}
    assert moves["eur-1"]["moves"] == [0.2] + [0] * 8
    assert moves["usd-up-1"]["moves"] == [0] + [-0.1] * 8
    assert moves["usd-down-1"]["moves"] == moves["eur-1"]["moves"]
    assert len(moves) == 22
    sizes = history(dates, price)["sizes"]
    assert sizes["EUR"] == [0] * 6 + [20_000]
    assert sizes["USD"] == [0] * 5 + [2_222, 8_889]


# Agreement with the engine and the published files


@pytest.mark.parametrize("period", PERIODS)
def test_the_frozen_engine_does_the_same_when_the_prices_really_move(replays, accounts, period):
    replay, account = replays[period], accounts[period]
    market, dates = replay.market, replay.result.dates
    start = market.dates.index(dates[0])
    rng = np.random.default_rng(1)
    busy = [i for i, day in enumerate(account[:-3]) if np.count_nonzero(day.weight) > 2]
    picks = [*rng.choice(busy, 5), *rng.choice([i for i in busy if account[i].opening.any()], 3)]
    turning = [i for i in busy if (account[i].order == HALVE).any()]
    for n, i in enumerate([*picks, *turning[:2]]):
        day = account[i]
        # Too large to sit near a limit by accident: costs and interest are a few dollars.
        first = -np.sign(day.weight) * rng.uniform(0, [0.05, 0.15, 0.3][n % 3], 9)
        second = first if n % 2 else np.zeros(9)
        t = start + i
        price = market.price[: t + 4].copy()
        price[t + 1] = price[t] * (1 + first)
        price[t + 2] = price[t + 1] * (1 + second)
        price[t + 3] = price[t + 2]
        moved = replace(market, dates=market.dates[: t + 4], price=price, rate=market.rate[: t + 4])
        moved = replace(moved, usd_rate=market.usd_rate[: t + 4])
        vote = replay.votes.vote[: t + 4].copy()
        vote[t + 1 :] = vote[t]
        votes = Votes(vote, vote.astype(float))
        real = run(moved, votes, RULES, dates[0], moved.dates[-1], keep_decisions=True)

        ours = after(day, first, second, LIMITS)
        balance = day.balance
        for k, step in enumerate(ours, 1):
            assert real.price_pnl[i + k] == pytest.approx(step["balance"] - balance, abs=0.01)
            balance = step["balance"]
            known = {
                CURRENCIES.index(d.currency): d for d in real.decisions if d.day == dates[i + k]
            }
            for j, order in enumerate(step["order"]):
                if order == CLOSE:
                    assert known[j].order in (Order.CLOSE, Order.OPEN)
                    if step["past"][j] and not step["flat"]:
                        assert known[j].gate == Gate.STOP_LOSS
                elif order == HALVE:
                    assert known[j].order == Order.RESIZE
                else:
                    assert known[j].order not in (Order.CLOSE, Order.RESIZE)


@pytest.mark.parametrize("period", PERIODS)
def test_the_five_published_crashes_cost_the_same_here(accounts, replays, period):
    dates = [day.isoformat() for day in replays[period].result.dates]
    for event in published(period, "crashes")["events"]:
        move = spread(**event["moves"])
        day = accounts[period][dates.index(event["on"]["worst_date"])]
        step = after(day, move, spread(), LIMITS)[0]
        assert step["balance"] / day.balance - 1 == pytest.approx(event["on"]["worst"], abs=1e-9)
        others = [
            d for d, name in zip(accounts[period], dates, strict=True) if name != event["start"]
        ]
        costs = [day.weight @ move for day in others]
        assert min(costs) == pytest.approx(event["on"]["worst"], abs=1e-9)
        assert float(np.median(costs)) == pytest.approx(event["on"]["middle"], abs=1e-9)


@pytest.mark.parametrize("period", PERIODS)
def test_every_jump_at_once_costs_what_the_main_page_says(accounts, period):
    facts = published(period, "dollar")
    saved = SAVED["periods"][period]
    i = saved["picks"]["jumps"]
    assert saved["dates"][i] == facts["all_jump_date"]
    day = accounts[period][i]
    step = after(day, -np.sign(day.weight) * np.array(SAVED["gaps"]), spread(), LIMITS)[0]
    assert 1 - step["balance"] / day.balance == pytest.approx(facts["all_jump_loss"], abs=1e-9)


@pytest.mark.parametrize("period", PERIODS)
def test_the_page_holds_what_the_account_owned_after_that_days_fills(replays, period):
    replay, saved = replays[period], SAVED["periods"][period]
    books = held_books(replay.market, replay.result)[0]
    day = np.repeat(np.arange(len(books)), saved["count"])
    shown = np.zeros_like(books)
    shown[day, saved["held"]["currency"]] = saved["held"]["weight"]
    assert np.abs(shown - books).max() < 1e-6
    assert np.array_equal(shown != 0, books != 0)

    # A position is in the book on the day it was filled, and gone on the day it was closed.
    for trade in replay.result.trades:
        j = CURRENCIES.index(trade.currency)
        opened, closed = (saved["dates"].index(d.isoformat()) for d in (trade.opened, trade.closed))
        assert np.sign(shown[opened, j]) == trade.side
        assert np.sign(shown[closed, j]) != trade.side


# The saved file


def same(a, b):
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b, strict=True))
    if isinstance(a, float) or isinstance(b, float):
        return a == pytest.approx(b, abs=0.011 if abs(b) > 100 else 1.1e-5)
    return a == b or (type(a) is type(b) is int and abs(a - b) <= 1 and a > 9)


def test_the_saved_file_is_what_the_code_writes():
    assert same({"label": LABEL, **page(RULES)}, SAVED)
