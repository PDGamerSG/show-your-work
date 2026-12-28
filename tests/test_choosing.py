"""The split between the dollar and the choice of currency, worked out again trade by trade."""

import json
from datetime import timedelta

import numpy as np
import pytest

from afterwards.choosing import choosing, daily_split, each_currency
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import CURRENCIES


@pytest.fixture(scope="module", params=["development", "final"])
def period(request):
    return request.param


@pytest.fixture(scope="module")
def replay(period):
    return replay_period(load_rules(), period)


def test_every_trade_matches_the_engine(replay):
    """The engine's own ledger: price profit, plus interest with our financing charge put back."""
    market = replay.market
    row = {day: i for i, day in enumerate(market.dates)}
    markup = load_rules()["costs"]["financing_markup_pct"]
    table = each_currency(replay)
    for made, trade in zip(table, replay.result.trades, strict=True):
        j, units, financing = CURRENCIES.index(trade.currency), trade.units, 0.0
        for t in range(row[trade.opened], row[trade.closed]):
            if market.dates[t] in trade.halvings:
                units /= 2
            nights = (market.dates[t + 1] - market.dates[t]) / timedelta(days=1)
            financing += units * market.price[t, j] * nights * markup / 36_500
        assert made[j] == pytest.approx(trade.price_pnl + trade.carry_pnl + financing, abs=0.01)


def test_the_two_parts_and_the_charges_add_up_to_the_result(replay):
    dollar, chosen = daily_split(replay)
    own = [CURRENCIES.index(t.currency) for t in replay.result.trades]
    whole = each_currency(replay)[np.arange(len(own)), own].sum()
    assert dollar.sum() + chosen.sum() == pytest.approx(whole, abs=1)


def test_the_page_has_these_numbers(replay, period):
    page = json.loads((WEB_DATA / period / "choosing.json").read_text(encoding="utf-8"))
    found = choosing(replay, load_rules())
    for name in ("dollar", "choosing"):
        assert page[name] == pytest.approx(found[name], abs=1)
    assert page["hat"]["middle"] == pytest.approx(found["hat"]["middle"], abs=1)
    assert page["hat"]["as_good"] == pytest.approx(found["hat"]["as_good"], abs=2)
    summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
    assert page["net"] == pytest.approx(summary["end_balance"] - summary["start_balance"], abs=1)
    assert page["charges"] == pytest.approx(summary["costs"] + summary["financing"], abs=1)
    parts = page["dollar"]["total"] + page["choosing"]["total"]
    assert parts - page["charges"] == pytest.approx(page["net"], abs=1)


def test_picking_the_best_currency_every_time_shows_up_as_choosing(replay):
    """The measure must be able to find skill. The best choice, with hindsight, beats any hat."""
    table = each_currency(replay)
    assert table.max(axis=1).sum() > table.mean(axis=1).sum() + 100_000
