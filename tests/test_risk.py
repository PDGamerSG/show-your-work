import math

import pytest

from showwork.risk import Ladder, entry_gate, room, stop_hit, wanted_size
from showwork.rules import load_rules
from showwork.types import Gate

RULES = load_rules()
LIMITS = RULES["limits"]


def test_each_size_limit_can_decide():
    sizing = RULES["sizing"]
    assert wanted_size(0.01, "EUR", sizing) == (pytest.approx(0.10), "planned loss")
    assert wanted_size(0, "EUR", sizing) == (0.25, "stress loss")
    # Even the smallest frozen stress gap caps size at 25%. Test a tighter cap here.
    assert wanted_size(0.001, "JPY", {**sizing, "position_cap": 0.15}) == (0.15, "position cap")


def test_more_volatility_never_increases_size():
    weights = [wanted_size(i / 1000, "CHF", RULES["sizing"])[0] for i in range(50)]
    assert weights == sorted(weights, reverse=True)
    assert weights[0] > weights[-1]


def test_stop_includes_the_boundary_but_not_a_flat_day():
    assert stop_hit(1, 100, 95, 0.05)
    assert stop_hit(-1, 100, 105, 0.05)
    assert not stop_hit(1, 100, 96, 0.05)
    assert not stop_hit(-1, 100, 104, 0.05)
    for side in (1, -1):
        assert not stop_hit(side, 100, 100, 0)
        assert stop_hit(side, 100, 100 - side, 0)


def test_refusals_have_one_reason_in_priority_order():
    assert entry_gate(math.nan, Gate.RETIRED, True) == Gate.MISSING_PRICE
    assert entry_gate(0, Gate.DAILY_LOSS, False) == Gate.MISSING_PRICE
    assert entry_gate(1, Gate.MONTHLY_LOSS, True) == Gate.MONTHLY_LOSS
    assert entry_gate(1, Gate.OK, True) == Gate.COOLING_OFF
    assert entry_gate(1, Gate.OK, False) == Gate.OK


@pytest.mark.parametrize("side", [-1, 1])
def test_room_checks_both_caps_and_accepts_exactly_a_quarter(side):
    assert room(0.25, side, 1.25, side * 0.5, LIMITS) == (0.25, Gate.OK)
    assert room(0.25, side, 1.375, 0, LIMITS) == (0.125, Gate.CUT_TO_FIT)
    assert room(0.25, side, 1, side * 0.6875, LIMITS) == (0.0625, Gate.CUT_TO_FIT)
    assert room(0.20, side, 1.45, 0, LIMITS) == (pytest.approx(0.05), Gate.CUT_TO_FIT)
    assert room(0.20, side, 1, side * 0.70, LIMITS) == (pytest.approx(0.05), Gate.CUT_TO_FIT)
    assert room(0.25, side, 1, side * 0.70, LIMITS) == (0, Gate.NO_ROOM)
    assert room(0.25, side, 1.45, 0, LIMITS) == (0, Gate.NO_ROOM)
    assert room(0.125, -side, 1, side * 1.0, LIMITS) == (0, Gate.NO_ROOM)
    assert room(0.25, -side, 1, side * 1.0, LIMITS) == (0.25, Gate.OK)
    assert room(0.25, -side, 1, side * 0.75, LIMITS) == (0.25, Gate.OK)


def test_drawdown_boundaries_wait_reset_and_return_by_time():
    ladder = Ladder(100, 100)
    for t, equity, expected in [(0, 95, 1), (1, 94, 0.5), (2, 95, 1), (3, 89, 0.5)]:
        assert ladder.step(t, equity, LIMITS) == Gate.OK
        assert ladder.factor == expected
    for t in range(4, 24):
        assert ladder.step(t, 88, LIMITS) == Gate.DRAWDOWN_PAUSE
        assert ladder.factor == 0
    for t in range(24, 87):
        assert ladder.step(t, 87, LIMITS) == Gate.OK
        assert (ladder.peak, ladder.high, ladder.factor) == (87, 100, 0.5)
    assert ladder.step(87, 87, LIMITS) == Gate.OK
    assert ladder.factor == 1


def test_gain_measured_from_restart_and_retirement_from_all_time_high():
    ladder = Ladder(100, 100)
    assert ladder.step(1, 88, LIMITS) == Gate.DRAWDOWN_PAUSE
    for t, equity, expected in [(21, 85, 0.5), (22, 87.54, 0.5), (23, 87.55, 1)]:
        assert ladder.step(t, equity, LIMITS) == Gate.OK
        assert ladder.factor == expected
    assert ladder.step(24, 80, LIMITS) == Gate.RETIRED
    assert ladder.step(100, 120, LIMITS) == Gate.RETIRED
    assert ladder.factor == 0


def test_further_loss_on_exit_can_retire_during_the_wait():
    ladder = Ladder(100, 100)
    ladder.step(0, 125, LIMITS)
    assert ladder.step(1, 110, LIMITS) == Gate.DRAWDOWN_PAUSE
    assert ladder.step(2, 100, LIMITS) == Gate.RETIRED
