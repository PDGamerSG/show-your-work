import json
from datetime import date, timedelta

import numpy as np
import pytest

from showwork import concentration as c
from showwork.engine import run
from showwork.rules import load_rules
from showwork.types import CURRENCIES, FACTORS, Market, Result, Trade, Votes

RULES = load_rules()
SETTINGS = RULES["evidence"]
EUR, JPY, CHF = (CURRENCIES.index(code) for code in ("EUR", "JPY", "CHF"))
START = date(2012, 1, 2)
UNRELATED = np.eye(9)  # every currency moves by the same amount, on its own


def book(**weights):
    return np.array([weights.get(code, 0.0) for code in CURRENCIES])


def market_from(price):
    dates = tuple(START + timedelta(days=i) for i in range(len(price)))
    blank = np.zeros_like(price)
    return Market(dates, price, blank, np.zeros(len(price)), *[blank] * 6)


def dollar_market(days=120, own=0.002):
    """Every currency follows one shared dollar move and adds a small move of its own."""
    rng = np.random.default_rng(3)
    shared = rng.normal(0, 0.006, (days, 1))
    return market_from(np.exp(np.cumsum(shared + rng.normal(0, own, (days, 9)), axis=0)))


def replay(market, sides):
    """Hold the same side of each currency from start to finish."""
    vote = np.zeros((*market.price.shape, len(FACTORS)), dtype=np.int8)
    vote[:, :, :2] = np.sign(sides)[None, :, None]
    votes = Votes(vote, vote.astype(float))
    return run(market, votes, RULES, market.dates[60], market.dates[-1])


# --- One book on one day


@pytest.mark.parametrize("count", range(1, 10))
@pytest.mark.parametrize("side", [1, -1])
def test_unrelated_currencies_give_a_ninth_each(count, side):
    # The basket's risk is 9 x (1/9)^2 = 1/9. A book of k has risk k and shares k/9 with it.
    # The squared correlation is (k/9)^2 / (k x 1/9) = k/9. Selling gives the same answer.
    some = np.where(np.arange(9) < count, 0.1 * side, 0)
    assert c.dollar_share(some, UNRELATED) == pytest.approx(count / 9)


def test_equal_and_opposite_positions_have_no_dollar_bet():
    assert c.dollar_share(book(EUR=0.2, JPY=-0.2), UNRELATED) == pytest.approx(0, abs=1e-12)


def test_a_book_without_risk_has_no_answer():
    assert c.dollar_share(np.zeros(9), UNRELATED) is None
    assert c.dollar_share(book(EUR=0.2), np.zeros((9, 9))) is None


def test_one_shared_dollar_move_shows_up_in_books_that_lean_one_way():
    market = dollar_market()
    today = c.covariances(c.daily_moves(market.price), 60)[-1]
    assert c.dollar_share(np.full(9, 0.1), today) == pytest.approx(1)
    assert c.dollar_share(np.full(9, -0.1), today) == pytest.approx(1)
    assert c.dollar_share(book(EUR=0.2, JPY=-0.2), today) < 0.1


def test_recent_days_count_more():
    moves = np.zeros((3, 9))
    moves[1, EUR], moves[2, EUR] = 0.04, 0.02
    table = c.covariances(moves, half_life=1)
    assert table[0, EUR, EUR] == 0
    assert table[1, EUR, EUR] == pytest.approx(0.5 * 0.0016)
    assert table[2, EUR, EUR] == pytest.approx(0.25 * 0.0016 + 0.5 * 0.0004)


def test_future_prices_never_change_a_past_forecast():
    price = dollar_market().price
    changed = price.copy()
    changed[81:] *= np.linspace(2, 9, 9)
    before, after = (c.covariances(c.daily_moves(p), 60) for p in (price, changed))
    np.testing.assert_array_equal(before[:81], after[:81])
    assert not np.array_equal(before[81], after[81])
    some = book(EUR=0.2, JPY=-0.1, CHF=0.1)
    assert c.dollar_share(some, before[80]) == c.dollar_share(some, after[80])


def test_a_missing_price_is_not_a_move():
    price = np.ones((4, 9))
    price[1, EUR] = np.nan
    price[3, EUR] = 1.1
    np.testing.assert_allclose(c.daily_moves(price)[:, EUR], [0, 0, 0, 0.1])


# --- The book the account really held


def test_books_are_rebuilt_from_trades_and_halvings():
    days = tuple(START + timedelta(days=i) for i in range(6))
    price = np.full((6, 9), 2.0)
    trade = Trade(
        "EUR", -1, days[1], days[4], 2, 2, 100, 0, 0, 0, 0, 0, "votes", halvings=(days[3],)
    )
    flat = np.zeros(6)
    result = Result(days, np.full(6, 1000.0), flat, flat, flat, flat, flat, (trade,))
    books, number = c.held_books(market_from(price), result)
    # 100 units at $2 is a fifth of $1,000. Then half of that. It is gone on the closing day.
    np.testing.assert_allclose(books[:, EUR], [0, -0.2, -0.2, -0.1, 0, 0])
    assert number[:, EUR].tolist() == [-1, 0, 0, 0, -1, -1]
    assert not books[:, JPY].any() and (number[:, JPY] == -1).all()


@pytest.mark.parametrize("sides", [np.ones(9), -np.ones(9), book(EUR=1), book(EUR=1, CHF=-1)])
def test_books_and_profits_match_the_engine(sides):
    market = dollar_market()
    result = replay(market, sides)
    books, _ = c.held_books(market, result)
    np.testing.assert_allclose(np.abs(books).sum(axis=1), result.gross, atol=1e-12)
    moves = c.daily_moves(market.price)
    whole, _ = c.profit_parts(books, moves[60:], c.covariances(moves, 60)[60:])
    np.testing.assert_allclose(whole.sum(axis=1) * result.equity[:-1], result.price_pnl[1:])


# --- The whole period


def two_days(books, moves):
    """One day of holding. With unrelated currencies, each is expected to match the basket."""
    return c.profit_parts(
        np.array([books, np.zeros(9)]), np.array([np.zeros(9), moves]), np.array([UNRELATED] * 2)
    )


def test_taking_the_dollar_out_by_hand():
    # The euro rises 9% and nothing else moves, so the basket rises 1%.
    # A fifth of the balance in euros makes 1.8%. Without the basket's 1% it makes 1.6%.
    whole, rest = two_days(book(EUR=0.2), book(EUR=0.09))
    assert whole.sum() == pytest.approx(0.018)
    assert rest.sum() == pytest.approx(0.016)
    assert c.explained_share(whole, rest) == pytest.approx(1 - 64 / 81)


def test_a_bet_that_explains_nothing_is_zero_and_no_profit_is_no_answer():
    # The euro stands still while the basket moves. Taking the basket out only adds swings.
    whole, rest = two_days(book(EUR=0.2, JPY=0.01), book(JPY=0.09))
    assert c.explained_share(whole, rest) == 0
    assert c.explained_share(np.zeros((1, 9)), np.zeros((1, 9))) is None


def test_random_directions_by_hand():
    # The basket rises 1.5%. Both bought: 2.7% and 2.1% are left, so 1 - (21/27)^2 = 32/81.
    # One bought and one sold: 0.9% before and 0.9% after, so nothing is explained.
    whole, rest = two_days(book(EUR=0.2, JPY=0.2), book(EUR=0.09, JPY=0.045))
    number = np.full((2, 9), -1)
    number[0, [EUR, JPY]] = 0, 1
    tries = c.random_directions(whole, rest, number, SETTINGS)
    assert len(tries) == SETTINGS["fakes"]
    assert set(tries.round(9)) == {0.0, round(32 / 81, 9)}
    assert 0.4 < np.mean(tries == tries.min()) < 0.6
    np.testing.assert_array_equal(tries, c.random_directions(whole, rest, number, SETTINGS))


def test_one_coin_covers_a_trade_for_its_whole_life():
    whole = np.zeros((2, 9))
    whole[:, EUR] = 0.01, 0.02
    number = np.full((3, 9), -1)
    number[:2, EUR] = 0
    # A single trade has the same swings whichever way round it is.
    tries = c.random_directions(whole, whole / 2, number, SETTINGS)
    np.testing.assert_allclose(tries, 0.75)


def test_the_range_closes_when_every_day_has_the_same_share():
    whole = np.random.default_rng(1).normal(size=(50, 9))
    assert c.likely_range(whole, whole / 2, SETTINGS) == pytest.approx((0.75, 0.75))


def test_the_range_contains_the_share_when_days_differ():
    rng = np.random.default_rng(1)
    whole = rng.normal(size=(400, 9))
    rest = whole * rng.uniform(0, 1, (400, 1))
    low, high = c.likely_range(whole, rest, SETTINGS)
    assert low < c.explained_share(whole, rest) < high


def test_every_position_jumps_at_once():
    # Euro: 25% x 8% = 2%. Franc: 10% x 17% = 1.7%. The directions do not cancel.
    books = np.array([book(EUR=-0.25, CHF=0.1), np.zeros(9)])
    gap = RULES["sizing"]["stress_gap"]
    np.testing.assert_allclose(c.all_jump_loss(books, gap), [0.037, 0])


def test_shares_are_grouped_by_the_number_of_positions():
    books = np.array([np.zeros(9), book(EUR=0.1), book(JPY=-0.3), book(EUR=0.1, JPY=0.1)])
    rows = c.shares_by_count(books, np.array([UNRELATED] * 4))
    assert [(row["positions"], row["days"]) for row in rows] == [(1, 2), (2, 1)]
    assert [row["share"] for row in rows] == pytest.approx([1 / 9, 2 / 9])


@pytest.mark.parametrize("side", [1, -1])
def test_all_nine_the_same_way_is_one_bet(side):
    market = dollar_market()
    facts = c.dollar_facts(market, replay(market, np.full(9, side)), RULES)
    assert facts["share"] > 0.97
    assert facts["random_share"] < facts["share"]
    assert facts["random_as_high"] < SETTINGS["fakes"] * 0.05


def test_offsetting_positions_are_not_a_dollar_bet():
    market = dollar_market()
    facts = c.dollar_facts(market, replay(market, book(EUR=1, CHF=-1)), RULES)
    alone, both = facts["by_count"]
    assert both["share"] < 0.1
    assert alone["share"] > 0.9  # one leg stops first, and what is left is a dollar bet
    assert facts["share"] < 0.4 < facts["random_share"]


def test_one_position_gives_the_same_answer_for_every_coin():
    market = dollar_market()
    facts = c.dollar_facts(market, replay(market, book(EUR=-1)), RULES)
    assert facts["random_low"] == pytest.approx(facts["share"])
    assert facts["random_high"] == pytest.approx(facts["share"])
    assert [row["positions"] for row in facts["by_count"]] == [1]


def test_no_positions_leaves_blanks_not_errors():
    market = dollar_market()
    facts = c.dollar_facts(market, replay(market, np.zeros(9)), RULES)
    assert facts["share"] is facts["low"] is facts["random_share"] is None
    assert facts["random_as_high"] is facts["all_jump_date"] is None
    assert facts["by_count"] == []
    assert facts["days_held"] == facts["all_jump_loss"] == 0
    assert json.loads(json.dumps(facts, allow_nan=False)) == facts
