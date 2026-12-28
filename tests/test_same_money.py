import json
from datetime import date

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.same_money import hold, same_money
from showwork.engine import prepare
from showwork.export import WEB_DATA
from showwork.rules import load_rules, with_changes
from showwork.study import replay_period
from showwork.types import CURRENCIES, Market

RULES = load_rules()


def test_one_currency_by_hand():
    days = (date(2020, 1, 1), date(2020, 1, 2), date(2020, 1, 3))
    table = np.ones((3, len(CURRENCIES)))
    price = table.copy()
    price[1:, 0] = 1.1  # the euro rises 10%, then stands still
    market = Market(days, price, table * 4.15, np.ones(3) * 0.5, *[table] * 6)
    # Costs are 1% of what is traded. Interest is 4.15 - 0.50 - 0.50 = 3.15% a year.
    rules = with_changes(
        RULES, **{"costs.one_way_bp": dict.fromkeys(CURRENCIES, 100), "costs.early_multiplier": 1}
    )
    shares = np.zeros(len(CURRENCIES))
    shares[0] = 0.5
    path = hold(prepare(market, rules), shares, 0, 2)
    # Day 1: buy 500,000 euros at 1.00 and pay 5,000.
    assert path[1] == pytest.approx(995_000)
    # Day 2: +50,000 from the price and 500,000 x 3.15% / 365 of interest. Half of that
    # balance is 522,521.58 dollars. We hold 550,000, so sell 27,478.42 and pay 1%.
    interest = 500_000 * 0.0315 / 365
    before = 995_000 + 50_000 + interest
    after = before - 0.01 * (550_000 - before / 2)
    assert path[2] == pytest.approx(after)
    # Day 3: one more day of interest, then sell everything and pay 1%.
    held = before / 2
    assert path[3] == pytest.approx(after + held * 0.0315 / 365 - 0.01 * held)


def test_a_seller_gains_when_the_price_falls_and_pays_the_interest():
    days = (date(2020, 1, 1), date(2020, 1, 2))
    table = np.ones((2, len(CURRENCIES)))
    price = table.copy()
    price[1, 0] = 0.9
    market = Market(days, price, table * 3.15, np.zeros(2), *[table] * 6)
    rules = with_changes(RULES, **{"costs.one_way_bp": dict.fromkeys(CURRENCIES, 0)})
    shares = np.zeros(len(CURRENCIES))
    shares[0] = -0.5
    # Selling 500,000 gains 50,000. The interest is paid, and so is the 0.50% to finance it.
    expected = 1_000_000 + 50_000 - 500_000 * (0.0315 + 0.005) / 365
    assert hold(prepare(market, rules), shares, 0, 1)[-1] == pytest.approx(expected)


@pytest.mark.parametrize("period", ["development", "final"])
def test_against_the_published_result_and_the_page_file(period):
    folder = WEB_DATA / period
    summary = json.loads((folder / "summary.json").read_text(encoding="utf-8"))
    data = same_money(replay_period(RULES, period), RULES)
    system, *choices = data["rows"]
    assert system["total_return"] == pytest.approx(summary["total_return"], abs=1e-6)
    bought, sold, average = choices
    for row in (system, bought, sold):
        assert row["exposure"] == pytest.approx(summary["average_exposure"], abs=1e-5)
    assert average["exposure"] < system["exposure"]  # buys and sells cancel over the years
    # Behind all three in practice, ahead of all three in the final test.
    ahead = [system["total_return"] > row["total_return"] for row in choices]
    assert ahead == [period == "final"] * 3

    saved = json.loads((folder / "same_money.json").read_text(encoding="utf-8"))
    assert saved["label"] == LABEL
    for row, expected in zip(data["rows"], saved["rows"], strict=True):
        assert row == pytest.approx(expected, abs=1.1e-5)
