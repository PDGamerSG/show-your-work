import json
from dataclasses import replace

import numpy as np
import pytest

from lab import PERIODS
from lab.selling import (
    GAINS,
    HOLDS,
    OWN,
    WAYS,
    Entries,
    Way,
    against_own,
    average_gain,
    entry_days,
    one_currency,
    one_way,
    read_record,
    sell,
    selling_table,
    verdict,
)
from lab.signals import facts, open_bench
from showwork.engine import prepare
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import CURRENCIES

RULES = load_rules()
SAVED = json.loads((WEB_DATA / "lab" / "selling.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def bench():
    return open_bench(RULES)


def table(net, price, way, **known):
    return one_currency(net, [float(p) for p in price], way, 2, **known)[0]


def test_a_time_exit_holds_for_that_many_fixings_whatever_our_votes_say():
    # Ordered at row 0, filled at row 1. The 0 at row 3 sells at row 4: three fixings later.
    assert table([2, 0, -1, -1, 0, 0], [100] * 6, Way("hold", 3)) == [2, 1, 1, 0, 0, 0]
    assert table([2, 0, 0], [100] * 3, Way("hold", 1)) == [2, 0, 0]


def test_the_same_side_waits_until_our_vote_has_dropped_below_the_entry_level():
    net = [2, 3, 3, 3, 1, 2, 2, 2]
    assert table(net, [100] * 8, Way("hold", 2)) == [2, 3, 0, 0, 0, 2, 2, 0]


def test_the_other_side_may_open_at_once():
    assert table([2, 2, -2, -2], [100] * 4, Way("hold", 2)) == [2, 2, -2, -2]


def test_a_gain_counts_from_the_fill_and_not_from_the_day_of_the_order():
    # From 100 it would be +2% at row 1. From the fill at 102 it is +2% only at row 3.
    price = [100, 102, 103, 104.1, 104.1]
    assert table([2] * 5, price, Way("gain", 0.02)) == [2, 2, 2, 0, 0]
    assert table([-2] * 4, [100, 100, 98, 98], Way("gain", 0.02)) == [-2, -2, 0, 0]


def test_a_trailing_exit_follows_the_best_price_so_far():
    price = [100, 100, 110, 108, 107, 107]
    assert table([2] * 6, price, Way("trail", 0.02)) == [2, 2, 2, 2, 0, 0]
    # A fall of 2% or more from the best sells. 108 is 1.8% below 110, and 107 is 2.7% below.


def test_our_own_exit_also_ends_the_gain_and_trail_ways():
    for way in (OWN, Way("gain", 0.05), Way("trail", 0.05)):
        assert table([2, 1, 0, 1, 2], [100] * 5, way) == [2, 1, 0, 0, 2]


def test_the_table_follows_the_engine_when_an_order_is_refused_or_closed():
    # The order at row 0 is refused, so the clock starts with the one at row 1.
    opened = [0, 0, 1, 0, 0, 0]
    assert table([2] * 6, [100] * 6, Way("hold", 2), opened=opened) == [2, 2, 2, 0, 0, 0]
    # An account limit closes it at row 2. Our votes may then open it again.
    opened, closed = [0, 1, 0, 1, 0], [False, False, True, False, False]
    found = table([2] * 5, [100] * 5, Way("hold", 9), opened=opened, closed=closed)
    assert found == [2, 2, 2, 2, 2]


def test_after_the_stop_nothing_opens_until_the_wait_is_over():
    price = [100, 100, 94, 94, 94, 94, 94]
    net, asked = one_currency([2] * 7, price, OWN, 2, stops=[0.05] * 7, cooloff=2)
    assert asked == [1, 0, 0, 0, 0, 1, 0]  # the stop fills at row 3, plus two fixings
    assert net[2] == 1


def test_our_own_exit_gives_the_published_result_and_its_table_agrees_with_the_engine(bench):
    for period in PERIODS:
        sold = sell(bench, OWN, period)
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        assert facts(sold.result)["total_return"] == pytest.approx(
            summary["total_return"], abs=1e-5
        )
        assert sold.result.trades == bench.trade(bench.net, period, enter_votes=2).trades


def test_no_position_is_held_longer_than_its_time(bench):
    result = sell(bench, Way("hold", 5), "final").result
    row = {day: t for t, day in enumerate(result.dates)}
    held = [(row[t.closed] - row[t.opened], t.exit_reason) for t in result.trades]
    assert {days for days, reason in held if reason == "votes"} == {5}
    assert max(days for days, _ in held) == 5


@pytest.mark.parametrize("way", [Way("hold", 5), Way("gain", 0.02), Way("trail", 0.02)])
def test_later_prices_and_votes_do_not_change_earlier_signals(bench, way):
    cut, rng = 3500, np.random.default_rng(1)
    price, net = bench.market.price.copy(), bench.net.copy()
    price[cut:] *= rng.uniform(0.9, 1.1, price[cut:].shape)
    net[cut:] = rng.integers(-3, 4, net[cut:].shape)
    market = replace(bench.market, price=price)
    distance, moved = (np.array(b.distance) for b in (bench.prepared, prepare(market, RULES)))
    real, _ = selling_table(bench.net, bench.market.price, way, 2, distance, 10)
    fake, _ = selling_table(net, price, way, 2, moved, 10)
    assert np.array_equal(real[:cut], fake[:cut])
    assert not np.array_equal(real[cut:], fake[cut:])


def test_the_average_gain_by_hand():
    price, nothing = np.array([[100.0], [100], [110], [121]]), np.zeros((4, 1))
    interest = np.array([[0.0], [1], [2], [3]])
    buy = Entries(np.array([1]), np.array([0]), np.array([1]))
    sell_it = Entries(np.array([1]), np.array([0]), np.array([-1]))
    assert average_gain(buy, price, interest, nothing, 1) == pytest.approx(0.11)
    assert average_gain(sell_it, price, interest, nothing, 1) == pytest.approx(-0.10)
    assert average_gain(buy, price, nothing, nothing, 1, shift=1) == pytest.approx(0.10)
    assert average_gain(buy, price, nothing, nothing, 9) == pytest.approx(
        0.21
    )  # ends with the data


def test_the_verdict_needs_a_corrected_chance_of_one_in_twenty():
    assert [verdict(0.01, 0.05), verdict(-0.01, 0.01), verdict(0.01, 0.051)] == [
        "better",
        "worse",
        "unsure",
    ]


def test_the_list_of_ways_is_the_one_we_fixed_first():
    assert len(WAYS) == 14
    assert SAVED["comparisons"] == 2 * (len(WAYS) - 1)
    for period in PERIODS:
        ways = SAVED["periods"][period]["ways"]
        assert [(w["kind"], w["size"]) for w in ways] == [(w.kind, w.size) for w in WAYS]


def test_the_saved_file_equals_the_code(bench):
    quick = [OWN, Way("hold", HOLDS[1]), Way("gain", GAINS[1]), Way("trail", 0.05)]
    for period in PERIODS:
        saved = {(w["kind"], w["size"]): w for w in SAVED["periods"][period]["ways"]}
        sold = [sell(bench, way, period) for way in quick]
        for way, one in zip(quick, sold, strict=True):
            row = saved[way.kind, way.size]
            assert one_way(way, one, RULES) == {k: v for k, v in row.items() if k != "against_own"}
        days = entry_days(bench, period)
        for found, row in zip(days, SAVED["periods"][period]["entry_days"], strict=True):
            same = found.keys() & row.keys()
            assert {k: found[k] for k in same} == {k: row[k] for k in same}


def test_the_range_against_our_own_exit_is_saved_as_computed(bench):
    own, other = (sell(bench, way, "final").result for way in (OWN, Way("trail", 0.05)))
    (found,) = against_own(own, [other], RULES)
    saved = SAVED["periods"]["final"]["ways"][-1]["against_own"]
    for name in ("difference", "low", "high"):
        assert found[name] == pytest.approx(saved[name], abs=1e-5)


def test_costs_explain_the_whole_gap_between_before_and_after(bench):
    for period in PERIODS:
        for way in SAVED["periods"][period]["ways"]:
            after = way["before_costs"] - way["costs_share"] - way["holding_share"]
            assert after == pytest.approx(way["total_return"], abs=3e-5)
    record = read_record(sell(bench, OWN, "final").result)
    assert record.opened.shape[1] == len(CURRENCIES)
