import json
from datetime import date

import numpy as np
import pytest

from lab import PERIODS
from lab.blotter import best_and_worst, bill, one_trade, page, stop_price
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import Trade

RULES = load_rules()
SAVED = json.loads((WEB_DATA / "lab" / "blotter.json").read_text(encoding="utf-8"))


def read(period, name):
    return json.loads((WEB_DATA / period / name).read_text(encoding="utf-8"))


def rows(period):
    columns = SAVED["periods"][period]["trades"]
    return [dict(zip(columns, row, strict=True)) for row in zip(*columns.values(), strict=True)]


def a_trade(side=1, exit_price=1.1, **changes):
    """1,000 units at 1.00 with a stop 5% away, so the planned loss is $50."""
    gain = side * 1000 * (exit_price - 1)
    parts = {"price_pnl": gain, "carry_pnl": 2.0, "costs": 1.0, "net_pnl": gain + 1} | changes
    days = date(2020, 1, 2), date(2020, 1, 6)
    return Trade(
        "EUR", side, *days, 1.0, exit_price, 1000.0, **parts, planned_loss=50.0, exit_reason="votes"
    )


@pytest.fixture(scope="module")
def replays():
    return {period: replay_period(RULES, period) for period in PERIODS}


def test_the_price_part_takes_the_rounding_so_the_bill_adds_up():
    # Rounded alone, 0.004 + 0.004 - 0 is 0.00 and the net is 0.01.
    parts = bill(a_trade(price_pnl=0.004, carry_pnl=0.004, costs=0.0, net_pnl=0.008))
    assert parts == {"price": 0.01, "interest": 0.0, "costs": 0.0, "net": 0.01}


@pytest.mark.parametrize(("side", "best", "worst"), [(1, 2.0, -0.6), (-1, 0.6, -2.0)])
def test_best_and_worst_count_in_planned_losses(side, best, worst):
    found = best_and_worst(a_trade(side), np.array([1.0, 1.1, 0.97, 1.02]))
    assert found == pytest.approx((best, worst))


def test_best_and_worst_are_never_on_the_wrong_side_of_the_opening():
    assert best_and_worst(a_trade(1), np.array([1.0, 0.99])) == pytest.approx((0, -0.2))
    assert best_and_worst(a_trade(-1), np.array([1.0, 0.99])) == pytest.approx((0.2, 0))


def test_the_stop_is_below_a_buy_and_above_a_sell():
    assert stop_price(a_trade(1)) == pytest.approx(0.95)
    assert stop_price(a_trade(-1)) == pytest.approx(1.05)


def test_shares_use_the_balance_of_the_day_before_the_opening():
    row = {date(2020, 1, 1): 0, date(2020, 1, 2): 1, date(2020, 1, 6): 2}
    found = one_trade(a_trade(), row, np.array([9, 1.0, 1.1]), np.array([10_000.0, 1, 1]))
    assert (found["balance"], found["size"], found["share"]) == (10_000, 0.1, 0.0101)
    assert (found["multiple"], found["days"], found["halved"]) == (2.02, 4, None)
    assert (found["best"], found["worst"]) == (2, 0)  # the 9 before the opening is not counted


@pytest.mark.parametrize("period", PERIODS)
def test_totals_equal_the_published_summary(period):
    summary, trades = read(period, "summary.json"), rows(period)
    assert len(trades) == summary["trades"] == {"development": 568, "final": 382}[period]
    assert sum(t["won"] for t in trades) == summary["wins"]
    cent_each = 0.005 * len(trades)
    earned = summary["end_balance"] - summary["start_balance"]
    assert sum(t["net"] for t in trades) == pytest.approx(earned, abs=cent_each)
    assert sum(t["costs"] for t in trades) == pytest.approx(summary["costs"], abs=cent_each)
    wins = [t["net"] for t in trades if t["won"]]
    assert np.mean(wins) == pytest.approx(summary["average_win"], abs=0.005)


@pytest.mark.parametrize("period", PERIODS)
def test_every_bill_adds_up_and_agrees_with_the_engine(period, replays):
    for row, trade in zip(rows(period), replays[period].result.trades, strict=True):
        cents = {name: round(row[name] * 100) for name in ("price", "interest", "costs", "net")}
        assert cents["price"] + cents["interest"] - cents["costs"] == cents["net"]
        assert row["price"] == pytest.approx(trade.price_pnl, abs=0.0201)
        if row["halved"] is None:
            moved = row["side"] * row["units"] * (row["exit"] - row["entry"])
            assert moved == pytest.approx(row["price"], abs=0.05)


@pytest.mark.parametrize("period", PERIODS)
def test_rows_agree_with_the_published_trades_and_reasons(period):
    data = SAVED["periods"][period]
    entries = read(period, "entries.json")["by_trade"]
    for row, old in zip(rows(period), read(period, "trades.json"), strict=True):
        opened = data["dates"][row["opened"]]
        assert (row["currency"], opened) == (old["currency"], old["opened"])
        assert data["dates"][row["closed"]] == old["closed"]
        assert (row["net"], row["days"]) == (old["net_pnl"], old["days"])
        assert row["share"] == pytest.approx(old["return_on_equity"], abs=1e-6)
        assert row["planned"] / row["balance"] == pytest.approx(old["planned_loss"], abs=1e-6)
        entry = entries[f"{opened}-{row['currency']}"]
        assert data["dates"][row["opened"] - 1] == entry["decided"]
        assert row["votes"] == entry["votes"]
        assert data["reasons"][row["reason"]] == entry["sentence"]


@pytest.mark.parametrize("period", PERIODS)
def test_a_stopped_trade_had_reached_its_stop_the_day_before(period):
    data = SAVED["periods"][period]
    for row in rows(period):
        before = data["prices"][row["currency"]][row["closed"] - 1]
        reached = row["side"] * (before - row["stop"]) <= 1e-5 * before
        assert reached == (row["exit_reason"] == "stop") or row["exit_reason"] == "end of test"
        assert row["worst"] <= 0 <= row["best"]


def test_only_practice_had_halved_trades(replays):
    for period in PERIODS:
        halved = sum(row["halved"] is not None for row in rows(period))
        assert halved == sum(bool(t.halvings) for t in replays[period].result.trades)
    assert not any(row["half_size"] or row["halved"] for row in rows("final"))


def close(a, b):
    """The same, but for the last digit of a rounded number."""
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(map(close, a, b))
    if isinstance(a, float) or isinstance(b, float):
        return a == pytest.approx(b, rel=2e-5, abs=0.011)
    return a == b


def test_the_saved_file_is_what_the_code_writes():
    fresh = json.loads(json.dumps(page(RULES), allow_nan=False))
    saved = {name: value for name, value in SAVED.items() if name != "label"}
    for period in PERIODS:  # 45,000 prices at once, not one by one
        ours, theirs = (x["periods"][period].pop("prices") for x in (fresh, saved))
        assert ours.keys() == theirs.keys()
        for name in ours:
            np.testing.assert_allclose(ours[name], theirs[name], rtol=2e-5)
    assert close(fresh, saved)
