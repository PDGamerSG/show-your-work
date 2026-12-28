import json
from collections import Counter
from dataclasses import replace
from datetime import date

import numpy as np
import pytest

from lab import LABEL, desk
from lab.desk import CHECKS, FAULTS, Limits, State, Ticket, after, ask, real_orders
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period

RULES = load_rules()
LIMITS = Limits.of(RULES)
OPEN = Ticket("a", "open", "EUR", "BUY", 1000.0, 1.0, date(2020, 1, 2))
CLOSE = replace(OPEN, id="b", kind="close", side="SELL")
FLAT = State(
    date(2020, 1, 3), date(2020, 1, 2), 10_000.0, 10_000.0, False, (), {"EUR": 1.0}, {}, {}
)
LONG = replace(FLAT, record={"EUR": 1000.0}, account={"EUR": 1000.0})


@pytest.fixture(scope="module")
def replays():
    return {p: replay_period(RULES, p) for p in ("development", "final")}


@pytest.fixture(scope="module")
def saved():
    return json.loads((WEB_DATA / "lab/desk.json").read_text(encoding="utf-8"))


def test_the_limits_come_from_the_rules():
    assert (LIMITS.cap, LIMITS.daily_loss, LIMITS.jumps["CHF"]) == (0.30, 0.015, 0.17)
    assert LIMITS.most_orders == 18  # nine currencies, one close and one opening each


@pytest.mark.parametrize(
    ("ticket", "state", "check"),
    [
        ({}, {"stopped": True}, "switch"),
        ({"decided": date(2020, 1, 1)}, {}, "day"),
        ({"side": "HOLD"}, {}, "numbers"),
        ({"units": float("nan")}, {}, "numbers"),
        ({"units": -5.0}, {}, "numbers"),
        ({"price": None}, {}, "price"),
        ({"price": float("inf")}, {}, "price"),
        ({"price": 1.081}, {}, "move"),
        ({"price": 1 / 1.081}, {}, "move"),
        ({}, {"sent": ("a",)}, "repeat"),
        ({"units": 3001.0}, {}, "cap"),
        ({"units": 2001.0}, {"record": {"EUR": 1000.0}}, "cap"),
        ({}, {"sent": tuple("bcdefghijklmnopqrs")}, "count"),
        ({}, {"before": 10_153.0}, "loss"),
        ({}, {"account": {"EUR": 1.0}}, "account"),
    ],
)
def test_each_check_stops_a_new_position(ticket, state, check):
    assert ask(OPEN, FLAT, LIMITS).stopped_by is None
    answer = ask(replace(OPEN, **ticket), replace(FLAT, **state), LIMITS)
    assert answer.stopped_by == check
    assert len(answer.steps) == [c.id for c in CHECKS].index(check) + 1  # nothing runs after it
    assert answer.alarm == (check in ("loss", "account"))


def test_a_close_must_fit_what_is_held():
    assert ask(CLOSE, LONG, LIMITS).stopped_by is None
    for wrong in (replace(CLOSE, side="BUY"), replace(CLOSE, units=1000.02)):
        assert ask(wrong, LONG, LIMITS).stopped_by == "held"
    assert ask(CLOSE, FLAT, LIMITS).stopped_by == "held"
    fewer = ask(CLOSE, replace(LONG, account={"EUR": 999.0}), LIMITS)
    assert (fewer.stopped_by, fewer.alarm) == ("account", True)


@pytest.mark.parametrize(
    ("change", "check", "alarm"),
    [
        ({"stopped": True}, "switch", False),
        ({"prices": {"EUR": 0.5}}, "move", False),
        ({"sent": tuple("cdefghijklmnopqrst")}, "count", False),
        ({"before": 20_000.0}, "loss", True),
        ({"account": {"EUR": 1001.0}}, "account", True),
    ],
)
def test_a_limit_never_holds_back_an_exit(change, check, alarm):
    answer = ask(CLOSE, replace(LONG, **change), LIMITS)
    assert answer.stopped_by is None
    let = [c.id for c, (verdict, _) in zip(CHECKS, answer.steps, strict=True) if verdict == "let"]
    assert let == [check]
    assert answer.alarm == alarm


def test_both_books_after_an_order():
    long = after(OPEN, FLAT)
    assert long.record == long.account == {"EUR": 1000.0}
    assert after(CLOSE, long).record == {}
    assert after(CLOSE, long).sent == ("a", "b")


def test_the_orders_are_the_published_ones(replays):
    """Rebuilt from the decisions alone, they open the same units as the engine's own trades."""
    for replay in replays.values():
        orders = list(real_orders(replay, RULES))
        opened = {(o.desk.today, o.ticket.currency): o.ticket for o in orders if o.order == "open"}
        trades = {(t.opened, t.currency): t for t in replay.result.trades}
        assert opened.keys() == trades.keys()
        for key, trade in trades.items():
            assert opened[key].signed == pytest.approx(trade.side * trade.units, abs=0.006)
            assert opened[key].price == pytest.approx(trade.entry)
        closed = Counter((o.desk.today, o.ticket.currency) for o in orders if o.order == "close")
        expected = Counter(
            (t.closed, t.currency) for t in replay.result.trades if t.exit_reason != "end of test"
        )
        assert closed == expected


def test_the_desk_does_not_need_the_future(replays):
    """An order and its desk stay the same when every later price changes."""
    replay = replays["final"]
    market, days = replay.market, replay.result.dates
    cut = market.dates.index(days[1000])
    price = market.price.copy()
    price[cut + 1 :] *= np.random.default_rng(1).uniform(0.5, 2, price[cut + 1 :].shape)
    other = replace(replay, market=replace(market, price=price))

    def before_cut(source):
        rows = [o for o in real_orders(source, RULES) if o.desk.today <= days[1000]]
        return [(o.ticket, o.desk) for o in rows]

    assert before_cut(other) == before_cut(replay)


def test_what_a_fault_adds_by_hand():
    # We wanted 100 units. The price then falls by 0.10, and a trade costs 0.01 a unit.
    real = desk.Real("final", "open", replace(OPEN, units=100.0), FLAT, 1, 0.01, -0.10)
    faults = {fault.id: fault for fault in FAULTS}
    rng = np.random.default_rng(1)

    def extra(name):
        ticket, _ = faults[name].plant(real, LIMITS, rng)
        return desk.extra_result(faults[name], real, ticket)

    assert extra("twice") == pytest.approx(-10 - 1)  # 100 more units
    assert extra("tenfold") == pytest.approx(-90 - 9)  # 900 more units
    assert extra("half_again") == pytest.approx(-5 - 0.5)
    assert extra("wrong_open") == pytest.approx(20)  # luck: 200 units the other way, same fee


def test_a_loop_is_cut_after_the_last_allowed_order():
    real = desk.Real("final", "open", OPEN, FLAT, 1, 0.01, 0.0)
    ticket, state = desk._loop(real, LIMITS, np.random.default_rng(1))
    assert len(set(state.sent)) == 18
    assert ticket.kind == "open" and not state.record
    assert ask(ticket, state, LIMITS).stopped_by == "count"


def test_the_faults_that_get_past_are_shown(saved):
    faults = {f["id"]: f for f in saved["faults"]}
    assert list(faults) == [f.id for f in FAULTS]
    for f in faults.values():
        assert f["stopped"] + f["missed"] == f["planted"] > 900
        assert sum(row["count"] for row in f["by"]) == f["stopped"]
        # A fault that is built to break a check can never get through, and the page says so.
        assert not (f["made_for_a_check"] and f["missed"])
    assert faults["tenfold"]["missed"] > 0  # ten times a very small order is still under the cap
    assert faults["wrong_open"]["stopped"] == 0
    assert faults["half_again"]["missed"] > 0


def assert_close(found, wanted):
    if isinstance(wanted, dict):
        assert found.keys() == wanted.keys()
        for key in wanted:
            assert_close(found[key], wanted[key])
    elif isinstance(wanted, list | tuple):
        assert len(found) == len(wanted)
        for one, two in zip(found, wanted, strict=True):
            assert_close(one, two)
    elif isinstance(wanted, float):
        # Another machine may round a cent, or a last digit, differently.
        near = 0.011 if abs(wanted) > 100 else 1.1e-5
        assert found == pytest.approx(wanted, rel=1e-9, abs=near)
    else:
        assert found == wanted


def test_the_page_file_is_up_to_date(saved):
    assert_close({"label": LABEL, **desk.page(RULES)}, saved)
