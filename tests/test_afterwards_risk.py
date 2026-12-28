import json
from datetime import date, timedelta

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.crashes import crashes, other_days
from afterwards.late import delayed, late
from afterwards.limits import falls, limits
from showwork.concentration import held_books
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import CURRENCIES, Gate, Order, Result, Votes

RULES = load_rules()


def test_other_days_hold_units_fixed_and_skip_the_event():
    # The euro falls 10%, the yen rises 5%. A short yen position loses too.
    days = [date(2020, 1, d) for d in range(1, 6)]
    books = np.zeros((5, len(CURRENCIES)))
    books[:, :2] = [[1, 0], [0, 0], [0.2, 0], [0.2, -0.2], [-0.1, 0]]
    move = np.zeros(len(CURRENCIES))
    move[:2] = [-0.1, 0.05]
    # Exclude the real day. That leaves 0%, -2%, -3%, +1%. Only -3% is past -2%.
    out = other_days(days, books, move, days[0], 0.02)
    assert out["days"] == 4
    assert out["middle"] == pytest.approx(-0.01)
    assert out["worst"] == pytest.approx(-0.03)
    assert out["worst_date"] == "2020-01-04"
    assert out["worst_positions"] == {"EUR": 0.2, "JPY": -0.2}
    assert out["over"] == 0.25


def test_month_uses_previous_close_and_peak_resets_after_pause():
    days = tuple(date(2020, 1, 30) + timedelta(days=d) for d in range(24))
    balance = np.array([105, 100, 98, 90] + [90] * 20, dtype=float)
    zeros = np.zeros(len(days))
    result = Result(days, balance, zeros, zeros, zeros, zeros, zeros, ())
    month, fall = falls(result, RULES["limits"])
    # 98 and 90 against January's closing 100. The peak stays at 105 until the restart.
    assert month[2:4] == pytest.approx([0.02, 0.1])
    assert fall[3] == pytest.approx(15 / 105)
    assert fall[-1] == 0


def test_shift_does_not_wrap_or_change_the_original():
    table = np.array([1, 0, -1])[:, None, None]
    votes = Votes(table, table * 5.0)
    shifted = delayed(votes, 1)
    assert shifted.vote.ravel().tolist() == [0, 1, 0]
    assert shifted.reading.ravel().tolist() == [0, 5, 0]
    assert votes.vote.ravel().tolist() == [1, 0, -1]
    assert not delayed(votes, 4).vote.any()


def assert_same(found, saved):
    """Equal in every word and date. Another machine may differ in a number's last digits."""
    if isinstance(saved, dict):
        assert found.keys() == saved.keys()
        for key in saved:
            assert_same(found[key], saved[key])
    elif isinstance(saved, list):
        assert len(found) == len(saved)
        for one, two in zip(found, saved, strict=True):
            assert_same(one, two)
    elif isinstance(saved, float):
        assert found == pytest.approx(saved, abs=1e-12)
    else:
        assert found == saved


@pytest.fixture(scope="module", params=["development", "final"])
def replay(request):
    return replay_period(RULES, request.param)


def published(period, name):
    return json.loads((WEB_DATA / period / f"{name}.json").read_text())


def test_crashes_use_actual_balances_and_the_selected_period(replay):
    data = crashes(replay, RULES)
    assert_same({"label": LABEL, **data}, published(replay.period, "crashes"))
    events = {e["currency"]: e for e in data["events"]}
    assert [c for c in events if events[c]["on"]["held"]] == ["GBP"]
    pound = events["GBP"]
    # Use the published daily balances, including the costs of trades during the shock.
    days = published("development", "days/2016")
    change = days["2016-06-27"]["equity"] / days["2016-06-23"]["equity"] - 1
    assert pound["on"]["actual"] == pytest.approx(change, abs=2e-8)
    for event in events.values():
        assert len(event["moves"]) == len(CURRENCIES)
        if event["period"] == replay.period and not event["on"]["held"]:
            # The previous fixing's votes determined what was held at the start.
            i = replay.result.dates.index(date.fromisoformat(event["start"]))
            prior = replay.result.dates[i - 1]
            decisions = [d for d in replay.result.decisions if d.day == prior]
            assert all(d.gate == Gate.OK for d in decisions)
            assert max(abs(d.net_votes) for d in decisions) < RULES["decision"]["enter_votes"]
        for mode in ("on", "off"):
            case = event[mode]
            assert case["days"] == len(replay.result.dates) - (event["period"] == replay.period)
            assert replay.start <= date.fromisoformat(case["worst_date"]) <= replay.end
    assert events["CHF"]["on"]["worst"] > events["CHF"]["off"]["worst"]


def test_limits_reach_published_drawdown_and_check_the_exit(replay):
    data = limits(replay, RULES)
    assert_same({"label": LABEL, **data}, published(replay.period, "limits"))
    rows = {row["name"]: row for row in data["rows"]}
    summary = published(replay.period, "summary")
    stop = rows["Fall to a full stop"]
    assert stop["peak"] == pytest.approx(-summary["largest_drawdown"])
    assert stop["date"] == summary["drawdown_to"]
    assert rows["Planned loss at the stop"]["peak"] == pytest.approx(summary["planned_trade_loss"])
    assert rows["Loss in the assumed jump"]["peak"] == pytest.approx(summary["stress_trade_loss"])
    net = rows["Net dollars"]
    if replay.period == "development":
        assert net["peak"] == pytest.approx(0.77971221)
        return
    result = replay.result
    assert net["date"] == "2026-09-21"
    assert net["peak"] == pytest.approx(0.94099040)
    assert rows["All positions"]["used"] == pytest.approx(1.00196609)
    i = result.dates.index(date(2026, 9, 21))
    orders = [d for d in result.decisions if d.day == result.dates[i - 1]]
    assert [(d.currency, d.order) for d in orders if d.order in (Order.OPEN, Order.CLOSE)] == [
        ("AUD", Order.CLOSE)
    ]
    books, _ = held_books(replay.market, result)
    # Even at unchanged prices the five remaining positions would exceed the limit.
    assert abs(books[i - 1].sum()) < net["limit"] < abs(sum(d.weight for d in orders))
    # Mark all six at the new prices without paying the single exit fee.
    market = replay.market
    t = market.dates.index(result.dates[i])
    values = books[i - 1] * result.equity[i - 1] * market.price[t] / market.price[t - 1]
    kept = abs(values.sum()) / (result.equity[i] + result.costs[i])
    assert kept == pytest.approx(0.73948858)
    assert kept < net["limit"]
    assert np.all(abs(books[i : i + 9].sum(axis=1)) > net["limit"])
    assert abs(books[i + 9].sum()) <= net["limit"]


def test_every_fixing_over_the_entry_cap_is_accounted_for(replay):
    result = replay.result
    runs = published(replay.period, "limits")["dollar_runs"]
    books, _ = held_books(replay.market, result)
    net = np.abs(books.sum(axis=1))
    cap = RULES["limits"]["net_dollar"]
    covered = []
    exits = []
    for run in runs:
        i = result.dates.index(date.fromisoformat(run["date"]))
        assert run["decision"] == result.dates[i - 1].isoformat()
        assert run["before"] == pytest.approx(net[i - 1])
        assert run["before"] <= cap + 1e-9
        assert run["after"] == pytest.approx(net[i])
        covered.extend(range(i, i + run["days"]))
        if run["planned"] > cap + 1e-9:
            orders = [d for d in result.decisions if d.day == result.dates[i - 1]]
            assert [d.order for d in orders if d.order not in (Order.NONE, Order.HOLD)] == [
                Order.CLOSE
            ]
            assert run["closed"] == ["AUD"]
            exits.append((run["date"], run["days"]))
    assert covered == np.flatnonzero(net > cap + 1e-9).tolist()
    if replay.period == "final":
        assert (len(runs), len(covered)) == (19, 77)
        assert exits == [("2019-02-07", 10), ("2026-09-21", 9)]
    else:
        assert (len(runs), len(covered)) == (10, 35)
        assert not exits


def test_delays_start_at_the_exact_published_total(replay):
    data = late(replay, RULES)
    assert_same({"label": LABEL, **data}, published(replay.period, "late"))
    steps = data["steps"]
    total = published(replay.period, "summary")["total_return"]
    assert steps[0]["total"] == pytest.approx(total, abs=1e-12)
    assert [(s["first"], s["last"]) for s in steps] == [
        *((i, i) for i in range(11)),
        (11, 20),
        (21, 40),
    ]
    expected = [1.8, 11.9, -1.0, -3.4] if replay.period == "final" else [-1.5, 3.9, -4.8, -7.3]
    assert [round(100 * steps[i]["total"], 1) for i in (2, 5, -2, -1)] == expected
