"""The four plain baskets and what they leave, worked out again with other arithmetic."""

import json
from datetime import timedelta

import numpy as np
import pytest

from afterwards.known_factors import basket_returns, by_month, known_factors, regress
from showwork.export import WEB_DATA
from showwork.metrics import monthly_returns
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import CURRENCIES


@pytest.fixture(scope="module", params=["development", "final"])
def period(request):
    return request.param


@pytest.fixture(scope="module")
def replay(period):
    return replay_period(load_rules(), period)


@pytest.fixture(scope="module")
def found(replay):
    return known_factors(replay, load_rules())


def baskets_by_hand(market, start, look_back):
    """One dollar a day, one currency at a time, with the names of what each basket holds."""
    dates, table = market.dates, []
    first = dates.index(start)

    def gained(t, j):
        nights = (dates[t] - dates[t - 1]) / timedelta(days=1)
        interest = (market.rate[t - 1, j] - market.usd_rate[t - 1]) / 100 * nights / 365
        return (market.price[t, j] - market.price[t - 1, j]) / market.price[t - 1, j] + interest

    def cheapness(t, j):
        past = [market.real_rate[k, j] for k in range(t - 1259, t + 1)]
        return sum(past) / len(past) - market.real_rate[t, j]

    def sides(t, score):
        ranked = sorted(range(len(CURRENCIES)), key=lambda j: score(t, j))  # a stable sort
        return ranked[-3:], ranked[:3]

    held = None
    for t in range(first, len(dates)):
        seen = t - 2  # filled one fixing later, and earning one after that
        if held is None or dates[seen].strftime("%Y-%m") != dates[seen - 1].strftime("%Y-%m"):
            held = [
                sides(seen, lambda t, j: market.rate[t, j]),
                sides(seen, lambda t, j: market.price[t, j] / market.price[t - look_back, j]),
                sides(seen, cheapness),
            ]
        made = [gained(t, j) for j in range(len(CURRENCIES))]
        row = [sum(made) / len(made)]
        row += [sum(made[j] for j in up) / 3 - sum(made[j] for j in down) / 3 for up, down in held]
        table.append(row)
    return np.array(table)


def fit_by_hand(ours, baskets, lags):
    """Normal equations, and Newey-West as one sum over every pair of rows."""
    n, table = len(ours), np.column_stack([baskets, np.ones(len(ours))])
    square = table.T @ table
    weights = np.linalg.solve(square, table.T @ ours)
    left = ours - table @ weights
    apart = np.abs(np.subtract.outer(np.arange(n), np.arange(n)))
    near = np.clip(1 - apart / (lags + 1), 0, None)
    middle = (table * left[:, None]).T @ near @ (table * left[:, None])
    spread = np.linalg.solve(square, np.linalg.solve(square, middle).T)
    error = np.sqrt(spread[-1, -1] * n / (n - table.shape[1]))
    return weights[-1], error, 1 - left.var() / ours.var()


@pytest.mark.parametrize(
    "name, look_back, step",
    [("months", 63, "months"), ("daily", 63, "days"), ("slower_momentum", 252, "months")],
)
def test_the_answer_comes_out_the_same_a_second_way(replay, found, name, look_back, step):
    result = replay.result
    ours = result.returns
    baskets = baskets_by_hand(replay.market, result.dates[0], look_back)
    lags, a_year = 10, 252
    if step == "months":
        lags, a_year = 6, 12
        ours = np.array([value for _, value in monthly_returns(result.dates, result.equity)])
        month = np.array([day.strftime("%Y-%m") for day in result.dates])
        logs = [np.log1p(baskets[month == m]).sum(axis=0) for m in np.unique(month)]
        baskets = np.expm1(logs)
    left, error, explained = fit_by_hand(ours, baskets, lags)
    answer = found if name == "months" else found[name]
    assert answer["explained"] == pytest.approx(explained, abs=2e-6)
    assert answer["left"] == pytest.approx(left * a_year, abs=2e-6)
    assert answer["t"] == pytest.approx(left / error, abs=2e-4)
    assert answer["high"] - answer["low"] == pytest.approx(3.92 * error * a_year, abs=4e-6)


def test_the_page_has_these_numbers(found, period):
    page = json.loads((WEB_DATA / period / "known_factors.json").read_text(encoding="utf-8"))
    assert page["months"] == found["months"] == {"development": 144, "final": 120}[period]
    again = [(found[name], page[name]) for name in ("daily", "slower_momentum")]
    for ours, theirs in ((found, page), *again):
        for name in ("explained", "left", "low", "high"):
            assert theirs[name] == pytest.approx(ours[name], abs=2e-6)
        assert theirs["t"] == pytest.approx(ours["t"], abs=2e-4)
    for ours, theirs in zip(found["baskets"], page["baskets"], strict=True):
        assert theirs == pytest.approx(ours, abs=2e-4)
    assert page["holding"] == pytest.approx(found["holding"], abs=0.01)


def test_a_basket_in_disguise_is_found_out(replay):
    """A system that only holds half of the carry basket must have nothing left to explain."""
    first = replay.market.dates.index(replay.result.dates[0])
    months = by_month(replay.result.dates, basket_returns(replay.market, first))
    weights, _, explained = regress(0.5 * months[:, 1], months, 6)
    assert weights == pytest.approx([0, 0, 0.5, 0, 0], abs=1e-9)
    assert explained == pytest.approx(1)
    # And a steady gain on top of it must show up as what is left.
    weights, _, _ = regress(0.5 * months[:, 1] + 0.002, months, 6)
    assert weights[0] == pytest.approx(0.002, abs=1e-9)


def test_how_long_and_how_much_it_trades(replay, found, period):
    result = replay.result
    held = [sum(t.opened < day <= t.closed for day in result.dates) for t in result.trades]
    middle = sorted(held)[(len(held) - 1) // 2 : len(held) // 2 + 1]
    assert found["holding"]["middle"] == pytest.approx(sum(middle) / len(middle))
    assert found["holding"]["average"] == pytest.approx(sum(held) / len(held), abs=0.005)
    # The dollars on the worse-fills page, over the average balance. Close, not equal.
    page = json.loads((WEB_DATA / period / "worse_fills.json").read_text(encoding="utf-8"))
    years = len(result.dates) / 252
    rough = page["traded"] / result.equity.mean() / years
    assert found["holding"]["traded_a_year"] == pytest.approx(rough, rel=0.02)
