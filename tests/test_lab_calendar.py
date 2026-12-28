import json
from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from lab import LABEL
from lab.calendar import (
    YEN_GAP_ENDS,
    closed_too,
    easter,
    monthly_moves,
    news_moves,
    no_new,
    open_days,
    p_values,
    page,
    quiet_days,
    rate_changes,
    redrawn_sums,
    turn_calendar,
    turn_days,
    turn_gap,
    turn_votes,
)
from lab.signals import open_bench
from showwork.data import _yen_without_target
from showwork.evidence import block_bootstrap
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import CURRENCIES

RULES = load_rules()
JPY = CURRENCIES.index("JPY")


@pytest.fixture(scope="module")
def bench():
    return open_bench(RULES)


def first_rows(market, stop):
    """The market as it was known at fixing `stop - 1`."""
    names = ("dates", "price", "rate", "usd_rate", "rate_age")
    return replace(market, **{name: getattr(market, name)[:stop] for name in names})


def test_the_closing_days_known_ahead_give_every_real_fixing_date(bench):
    assert [easter(year) for year in (2005, 2008, 2024)] == [
        date(2005, 3, 27),
        date(2008, 3, 23),
        date(2024, 3, 31),
    ]
    real = [day for day in bench.market.dates if day.year >= 2005]
    assert open_days(date(2005, 1, 1), real[-1]) == real


def test_the_turn_is_the_last_fixing_and_the_first_three():
    # Friday 29 March 2024 was Good Friday, so the 28th was the last fixing.
    turn = turn_calendar(date(2024, 3, 20), date(2024, 4, 10))
    around = [day for day, inside in turn.items() if inside and date(2024, 3, 20) < day]
    assert around[:5] == [
        date(2024, 3, 28),
        date(2024, 4, 2),
        date(2024, 4, 3),
        date(2024, 4, 4),
        date(2024, 4, 30),
    ]


def test_the_basket_is_held_for_the_turn_moves_and_no_others(bench):
    dates = bench.market.dates
    votes, turn = turn_votes(dates)[:, 0], turn_days(dates)
    # A vote at fixing t is filled at t + 1 and earns the move into t + 2.
    rows = bench.rows("final")
    assert np.array_equal(votes[rows][:-2], turn[rows][2:])
    trades = bench.trade(turn_votes(dates), "final").trades
    by_votes = [t for t in trades if t.exit_reason == "votes" and t.opened > date(2017, 2, 1)]
    row = {day: t for t, day in enumerate(dates)}
    held = [turn[row[t.opened] + 1 : row[t.closed] + 1] for t in by_votes]
    assert len(held) > 600 and all(moves.all() for moves in held)
    whole = sum(len(moves) == 4 for moves in held)
    assert whole > 0.95 * len(held)  # a loss limit can delay an opening, so a few are shorter


def test_a_month_that_the_file_does_not_finish_has_no_move(bench):
    market = bench.market
    moves = monthly_moves(market, date(2017, 1, 2), date(2026, 12, 24))
    assert moves.shape == (10, 12, 9)
    assert np.argwhere(np.isnan(moves[:, :, 0])).tolist() == [[9, 11]]
    price = dict(zip(market.dates, market.price[:, 0], strict=True))
    expected = price[date(2017, 1, 31)] / price[date(2016, 12, 30)] - 1
    assert moves[0, 0, 0] == pytest.approx(expected)


def test_the_correction_compares_with_the_largest_of_every_shuffle():
    real = np.array([[3.0, 1.0]])
    flipped = np.array([[[1.0, -4.0]], [[-3.0, 0.5]], [[0.2, 0.1]]])
    alone, together = p_values(real, flipped)
    assert alone.tolist() == [[2 / 4, 2 / 4]]
    assert together.tolist() == [[3 / 4, 3 / 4]]


def test_the_quick_redraw_agrees_with_the_published_one():
    values = np.random.default_rng(3).normal(0.1, 1, (600, 1))
    means = redrawn_sums(values, RULES, RULES["evidence"]["bootstrap_block"]) / len(values)
    low, high, _ = block_bootstrap(values, RULES)
    assert np.percentile(means, [2.5, 97.5]) == pytest.approx([low[0], high[0]], abs=0.006)


def test_the_turn_gap_by_hand():
    moves = np.array([0.03, 0.01, 0.01, 0.01] * 50)
    found = turn_gap(moves, np.arange(200) % 4 == 0, RULES)
    assert (found["turn"], found["other"], found["gap"]) == (0.03, 0.01, 0.02)
    assert found["low"] == found["high"] == 0.02


def test_only_real_changes_are_rate_news(bench):
    market = first_rows(bench.market, 8)
    dates = (date(2006, 3, 7), date(2006, 3, 8), date(2006, 3, 9), date(2006, 3, 10))
    dates += (date(2006, 3, 13), date(2006, 3, 14), date(2006, 3, 15), date(2006, 3, 16))
    rate, age, usd = np.full((8, 9), 2.0), np.ones((8, 9)), np.full(8, 4.0)
    rate[:3, 0] = np.nan  # the euro starts late
    rate[4, 4] = 2.0007  # a crumb
    rate[3:, JPY] = 1.85  # the first number after the gap
    rate[5:, 2] = 2.25  # a rise
    rate[6:, 3] = 1.5  # a cut, but the last number before it is too old
    age[5, 3] = 15
    usd[6:] = 4.5
    own, dollar = rate_changes(
        replace(market, dates=dates, rate=rate, rate_age=age, usd_rate=usd), RULES
    )
    assert np.argwhere(own).tolist() == [[5, 2]]
    assert own[5, 2] == 0.25
    assert dollar.tolist() == [0, 0, 0, 0, 0, 0, 0.5, 0]


def test_the_yen_gaps_are_the_ones_the_data_loader_fills():
    for last in YEN_GAP_ENDS:
        assert _yen_without_target(last)
        assert not _yen_without_target(last.replace(day=last.day + 1))


def test_the_file_shows_a_rate_after_the_announcement(bench):
    # The US central bank cut on Wednesday 18 September 2024, for the day after.
    _, dollar = rate_changes(bench.market, RULES)
    row = bench.market.dates.index(date(2024, 9, 20))
    assert dollar[row - 2 : row + 1].tolist() == [0, 0, -0.5]


@pytest.mark.filterwarnings("ignore:invalid value")  # one event is too few for a range
def test_moves_around_one_rate_rise_by_hand(bench):
    market = first_rows(bench.market, 60)
    price = np.ones((60, 9))
    price[25:, 0] = 1.1  # five fixings before the file shows the rise
    price[30:, 0] = 1.1 * 1.02  # the day itself
    price[33:, 0] = 1.1 * 1.02 * 0.99  # three fixings later
    change = np.zeros((60, 9))
    change[30, 0], change[31, 1], change[50, 2] = 0.25, -0.25, 0.25  # the last has no whole window
    found = news_moves(replace(market, price=price), change, slice(12, 60), RULES)
    assert (found["rise"]["events"], found["cut"]["events"]) == (1, 1)
    averages = {name: move["average"] for name, move in found["rise"]["moves"].items()}
    assert averages == pytest.approx(
        {"before_10": 0.1, "day": 0.02, "after_1": 0, "after_5": -0.01, "after_20": -0.01}
    )


def test_a_quiet_currency_keeps_a_position_but_opens_none():
    own, dollar = np.zeros((9, 9)), np.zeros(9)
    own[1, 0] = 0.25
    quiet = quiet_days(own, dollar)
    assert quiet[:, 0].tolist() == [False, True, True, True, True, True, False, False, False]
    assert not quiet[:, 1:].any()
    dollar[3] = -0.25
    assert quiet_days(own, dollar)[3:8].all()
    net = np.repeat(np.array([3, 3, 1, 0, -2, -1, 2, 2, 2])[:, None], 9, axis=1)
    assert no_new(net, quiet)[:, 0].tolist() == [3, 1, 1, 0, -1, -1, 2, 2, 2]
    assert closed_too(net, quiet)[:, 0].tolist() == [3, 0, 0, 0, 0, 0, 2, 2, 2]


def test_no_trade_opens_on_a_quiet_day(bench):
    quiet = quiet_days(*rate_changes(bench.market, RULES))
    row = {day: t for t, day in enumerate(bench.market.dates)}
    for arm in (no_new, closed_too):
        trades = bench.trade(arm(bench.net, quiet), "final", enter_votes=2).trades
        assert trades
        assert not any(quiet[row[t.opened] - 1, CURRENCIES.index(t.currency)] for t in trades)


def test_later_rows_cannot_change_an_earlier_signal(bench):
    market, stop = bench.market, 4000
    rng = np.random.default_rng(1)
    rate, usd, age = market.rate.copy(), market.usd_rate.copy(), market.rate_age.copy()
    for table in (rate, usd, age):
        table[stop:] = rng.uniform(0, 9, table[stop:].shape)
    quiet = quiet_days(*rate_changes(market, RULES))
    scrambled = replace(market, rate=rate, usd_rate=usd, rate_age=age)
    changed = quiet_days(*rate_changes(scrambled, RULES))
    assert np.array_equal(quiet[:stop], changed[:stop])
    assert not np.array_equal(quiet[stop:], changed[stop:])
    # The turn needs only dates that are public in advance: cutting the file changes nothing.
    assert np.array_equal(turn_votes(market.dates[:stop]), turn_votes(market.dates)[:stop])
    assert np.array_equal(turn_days(market.dates[:stop]), turn_days(market.dates)[:stop])


def test_the_saved_page_is_what_the_code_gives():
    saved = json.loads((WEB_DATA / "lab" / "calendar.json").read_text(encoding="utf-8"))
    assert saved == {"label": LABEL, **page(RULES)}
    assert len(saved["seasons"]["cells"]) == saved["seasons"]["looks"] == 108
    for period in ("development", "final"):
        published = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        ours = saved["news"][period]["arms"]["ours"]
        assert ours["total_return"] == pytest.approx(published["total_return"], abs=1e-5)
