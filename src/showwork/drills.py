"""Six small, invented faults. Stories: docs/research/firms.md and the ECB price file."""

import json
from dataclasses import replace
from datetime import date
from hashlib import sha256
from itertools import pairwise

import numpy as np

from .audit import BooksDoNotBalance, check_books
from .engine import run
from .rules import with_changes
from .types import CURRENCIES, FACTORS, Gate, Market, Votes


def _example(rules, prices, currency="EUR", side=1):
    """One warm-up day, a decision, a fill, a shock and an exit."""
    dates = tuple(date(2012, 1, d) for d in range(9, 14))
    j = CURRENCIES.index(currency)
    price = np.ones((len(dates), len(CURRENCIES)))
    price[:, j] = prices
    market = Market(
        dates,
        price,
        np.zeros_like(price),
        np.zeros(len(dates)),
        *[np.zeros_like(price) for _ in range(6)],
    )
    vote = np.zeros((*price.shape, len(FACTORS)), dtype=np.int8)
    vote[1:4, j, : rules["decision"]["enter_votes"]] = side
    votes = Votes(vote, vote.astype(float))
    result = run(market, votes, rules, dates[1], dates[-1], keep_decisions=True)
    return market, result


def _knight(rules):
    market, result = _example(rules, [1, 1, 1, 0.99, 0.99])
    check_books(market, result, rules)
    # The account took two fills. The independent order record still has one.
    changes = result.equity - result.equity[0]
    twice = replace(result, equity=result.equity + changes, costs=result.costs * 2)
    try:
        check_books(market, twice, rules)
    except BooksDoNotBalance as error:
        finding = str(error)
    else:
        finding = ""
    loss = twice.equity[0] - twice.equity[-1]
    return {
        "id": "knight",
        "title": "The same order sent twice",
        "story": "In 2012, Knight Capital turned 212 orders into about four million trades "
        "in roughly 45 minutes. It lost over $460 million.",
        "injected": "The account filled one euro order twice. The order list shows one fill.",
        "without_control": f"The two fills lost ${loss:,.2f} together.",
        "with_control": finding or "The extra fill went unnoticed.",
        "caught_by": "The second set of books",
        "passed": bool(finding and loss > 0),
    }


def _jump(prices, limit):
    for previous, current in pairwise(prices):
        change = current / previous - 1
        if abs(change) > limit:
            return change
    return None


def _swapped_quote(rules):
    quotes = [1.25] * 5
    quotes[3] = 1 / quotes[3]
    _, unchecked = _example(rules, quotes)
    change = _jump(quotes, rules["sizing"]["stress_gap"]["EUR"])
    loss = -unchecked.price_pnl[2]
    return {
        "id": "swapped_quote",
        "title": "An upside-down price",
        "story": "In 2022, a Citi trader put a value in the quantity field. "
        "A planned $58 million order became a $444 billion order.",
        "injected": "One euro price reads 0.80 dollars instead of 1.25.",
        "without_control": f"The price alone shows a one-day loss of ${loss:,.2f}.",
        "with_control": (
            f"The data check flags a {change:+.0%} move for review."
            if change is not None
            else "The price went through."
        ),
        "caught_by": "A one-day move larger than the euro stress jump",
        "passed": bool(change is not None and loss > 0),
    }


def _missing_price(rules):
    prices = [1, np.nan, 1, 1, 1]
    _, checked = _example(rules, prices)
    prices[1] = prices[0]  # The unchecked feed silently repeats yesterday's quote.
    _, unchecked = _example(rules, prices)
    gate = checked.decisions[0].gate
    return {
        "id": "missing_price",
        "title": "A price goes missing",
        "story": "The Futures Industry Association recommends checking the age of a price "
        "and comparing it with earlier prices.",
        "injected": "The euro has no price at the first decision.",
        "without_control": "Using yesterday's price, the system orders euros worth "
        f"{unchecked.decisions[0].weight:.0%} of the account.",
        "with_control": (
            "The first order is refused. A fresh price arrives the next day."
            if gate == Gate.MISSING_PRICE
            else "The missing price went unnoticed."
        ),
        "caught_by": "The price check before an order",
        "passed": gate == Gate.MISSING_PRICE
        and checked.decisions[0].weight == 0
        and unchecked.decisions[0].weight > 0,
    }


def _fingerprint(rules):
    # Freeze a copy in memory. The project's rules file is never changed by a drill.
    return sha256(json.dumps(rules, sort_keys=True, default=str).encode()).digest()


def _edited_rule(rules):
    frozen = _fingerprint(rules)
    cap = rules["sizing"]["position_cap"]
    changed = with_changes(rules, **{"sizing.position_cap": cap / 2})
    _, original = _example(rules, [1] * 5)
    _, unchecked = _example(changed, [1] * 5)
    old = original.decisions[0].weight
    new = unchecked.decisions[0].weight
    blocked = _fingerprint(changed) != frozen
    return {
        "id": "edited_rule",
        "title": "A rule changes after approval",
        "story": "At Two Sigma, 14 models were changed without approval. "
        "The SEC found that staff could edit settings in use.",
        "injected": f"The position cap changes from {cap:.0%} to {cap / 2:.0%} after freezing.",
        "without_control": f"The order changes from {old:.0%} to {new:.0%} of the account.",
        "with_control": (
            "The fingerprints differ. The changed rules are refused."
            if blocked
            else "The edited rules passed the check."
        ),
        "caught_by": "The frozen rule fingerprint",
        "passed": blocked and old != new,
    }


def _leaking_vote(prices):
    return np.sign(np.diff(prices, append=prices[-1])).astype(int)


def _lookahead():
    prices = np.array([1, 1, 1.01])
    complete = _leaking_vote(prices)
    shortened = _leaking_vote(prices[:-1])
    changed = not np.array_equal(complete[:-1], shortened)
    return {
        "id": "lookahead",
        "title": "Tomorrow changes today's vote",
        "story": "Jane Street described an alarm for trades that look too profitable. "
        "It can point to a price error.",
        "injected": "A test vote reads the next day's euro price.",
        "without_control": f"The vote is {complete[1]:+d} before the rise happens.",
        "with_control": f"Removing tomorrow changes the vote to {shortened[1]}."
        if changed
        else "The vote did not change.",
        "caught_by": "Repeat the vote with tomorrow cut off",
        "passed": changed,
    }


def _swiss(rules):
    prices = [np.exp(-0.001), 1, 1, 1.17, 1.17]
    no_stress = with_changes(rules, **{"sizing.stress_loss": float("inf")})
    _, unchecked = _example(no_stress, prices, "CHF", -1)
    _, checked = _example(rules, prices, "CHF", -1)
    (large,) = unchecked.trades
    (small,) = checked.trades
    budget = checked.equity[0] * rules["sizing"]["stress_loss"]
    charges = small.costs - small.carry_pnl  # Both policy rates are zero.
    return {
        "id": "swiss",
        "title": "A jump through a stop",
        "story": "On 15 January 2015, Switzerland stopped holding its currency down. "
        "The franc rose 16% against the dollar between two daily fixings.",
        "injected": "In this invented example, the Swiss franc rises 17% in one day "
        "against a short position.",
        "without_control": f"The larger position loses ${-large.net_pnl:,.2f} after costs.",
        "with_control": f"The price loss is ${-small.price_pnl:,.2f} "
        f"({-small.price_pnl / checked.equity[0]:.1%} of the account). "
        f"Fees and financing add ${charges:,.2f}.",
        "caught_by": "Size the position for a jump before opening it",
        "passed": bool(
            small.exit_reason == large.exit_reason == "stop"
            and -large.price_pnl > budget
            and small.planned_loss < -small.price_pnl
            and -small.net_pnl <= budget + charges + 1e-8
        ),
    }


def run_drills(rules: dict) -> list[dict]:
    return [
        _knight(rules),
        _swapped_quote(rules),
        _missing_price(rules),
        _edited_rule(rules),
        _lookahead(),
        _swiss(rules),
    ]
