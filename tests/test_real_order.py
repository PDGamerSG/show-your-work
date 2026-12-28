"""The order on the page must be one the engine filled, at the price the test charged for it."""

import json

import pytest

from afterwards.real_order import real_order
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period


@pytest.mark.parametrize("period", ["development", "final"])
def test_the_page_shows_a_real_order_and_its_real_charge(period):
    rules = load_rules()
    replay = replay_period(rules, period)
    found = real_order(replay, rules)
    page = json.loads((WEB_DATA / period / "real_order.json").read_text(encoding="utf-8"))
    assert {k: v for k, v in page.items() if k != "label"} == pytest.approx(found)

    # A second way: the page's own list of trades has it, and the engine's costs hold the charge.
    trades = json.loads((WEB_DATA / period / "trades.json").read_text(encoding="utf-8"))
    row = [t for t in trades if (t["opened"], t["currency"]) == (found["filled"], "EUR")]
    assert [t["side"] for t in row] == [found["side"]]
    trade = next(
        t
        for t in replay.result.trades
        if t.opened.isoformat() == found["filled"] and t.currency == "EUR"
    )
    if not trade.halvings:
        exit_charge = trade.units * trade.exit * found["charge_bp"] / 10_000
        assert trade.costs == pytest.approx(found["charge"] + exit_charge, abs=0.01)
    assert found["dollars"] <= found["largest_any"]
