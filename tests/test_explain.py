from datetime import date
from itertools import product

import numpy as np
import pytest

from showwork.explain import nearest_flip, reading_text, sentence
from showwork.rules import load_rules, with_changes
from showwork.types import FACTORS, Action, Decision, Gate, Order

CARRY, STORM = FACTORS.index("carry"), FACTORS.index("storm")
# Storm can only oppose Carry or have no view.
VOTE_SETS = [v for v in product((-1, 0, 1), repeat=5) if v[STORM] in (0, -v[CARRY])]


def decision(votes, action, order, gate=Gate.OK):
    return Decision(
        day=date(2010, 5, 28),
        currency="JPY",
        votes=votes,
        net_votes=sum(votes),
        action=action,
        order=order,
        gate=gate,
        size_limit="",
        weight=0.0,
        planned_loss=0.0,
        stress_loss=0.0,
    )


def test_readings_describe_the_numbers():
    assert reading_text("trend", 2, 1) == "Up over 2 of 3 periods"
    assert reading_text("trend", -3, -1) == "Down over 3 of 3 periods"
    assert reading_text("carry", -1, -1) == "Pays 1.00% less than the dollar"
    assert reading_text("carry", 0.25, 0) == "Pays 0.25% more than the dollar"
    assert reading_text("value", -0.08, 1) == "7.69% below its five-year average after inflation"
    assert reading_text("storm", 2.4, 1) == "Moves are 2.40 times normal"
    assert reading_text("crowd", 0.95, -1) == (
        "Four reports ago, the net position ranked at 95.0% and has since fallen"
    )
    for factor in FACTORS:
        assert reading_text(factor, np.nan, 0) == "No current reading"
    with pytest.raises(ValueError, match="unknown"):
        reading_text("unknown", 1, 1)


def test_a_storm_reading_never_rounds_onto_the_line():
    assert reading_text("storm", 1.5004, 1) == "Moves are 1.5004 times normal"
    assert reading_text("storm", 1.4996, 0) == "Moves are 1.4996 times normal"


@pytest.mark.parametrize(
    ("order", "gate", "reason"),
    [
        (Order.CLOSE, Gate.OK, "The vote no longer backs the open position, so we close it."),
        (Order.CLOSE, Gate.STOP_LOSS, "The price hit the stop, so we must close."),
        (
            Order.CLOSE,
            Gate.NO_ROOM,
            "so we close it. The exposure limits leave too little room for this trade.",
        ),
        (
            Order.CLOSE,
            Gate.DRAWDOWN_PAUSE,
            "The loss from the peak has paused trading. We must close the open position.",
        ),
        (Order.OPEN, Gate.OK, "That reaches the net two we need to open a position."),
    ],
)
def test_the_reason_says_what_happens_to_the_position(order, gate, reason):
    d = decision((1, 1, 0, 0, 0), Action.STAY_OUT, order, gate)
    assert sentence(d, [], load_rules()).endswith(reason)


def test_reason_uses_the_vote_count_and_entry_rule():
    rules = load_rules()
    d = decision((1, -1, 0, 1, 0), Action.STAY_OUT, Order.NONE)
    assert sentence(d, [2, -1, -0.02, 2.4, 0.5], rules) == (
        "STAY OUT of the yen. Two factors say buy, one says sell, two have no view. "
        "We need a net two to open a position."
    )
    changed = with_changes(rules, **{"decision.enter_votes": 3})
    assert "net three" in sentence(d, [], changed)
    # Dropping Carry alone is no use here. Storm would go quiet with it.
    assert nearest_flip(d, rules) == "If Crowd voted buy, the votes would say BUY."
    assert nearest_flip(d, changed) == (
        "If Value voted buy and Crowd voted buy, the votes would say BUY."
    )


def test_a_single_vote_can_keep_an_existing_position():
    d = decision((1, 0, 0, 0, 0), Action.BUY, Order.RESIZE)
    assert sentence(d, [], load_rules()) == (
        "BUY the yen. One factor says buy, four have no view. "
        "The vote still backs the open position. "
        "We halve it, because the balance has fallen too far from its best."
    )
    assert nearest_flip(d, load_rules()) == "If Trend had no view, the votes would say STAY OUT."


@pytest.mark.parametrize(
    ("gate", "reason"),
    [
        (Gate.MISSING_PRICE, "no price"),
        (Gate.RETIRED, "overall loss limit"),
        (Gate.DRAWDOWN_PAUSE, "loss from the peak"),
        (Gate.MONTHLY_LOSS, "monthly loss limit"),
        (Gate.DAILY_LOSS, "daily loss limit"),
        (Gate.COOLING_OFF, "waiting after a stop"),
        (Gate.NO_ROOM, "too little room"),
        (Gate.CUT_TO_FIT, "cut the size"),
        (Gate.STOP_LOSS, "hit the stop"),
    ],
)
def test_risk_rule_is_named_in_both_explanations(gate, reason):
    rules = load_rules()
    if gate == Gate.CUT_TO_FIT:
        d = decision((1, 1, 0, 0, 0), Action.BUY, Order.OPEN, gate)
        assert "would say STAY OUT" in nearest_flip(d, rules)
    else:
        d = decision((1, 1, 0, 0, 0), Action.STAY_OUT, Order.NONE, gate)
        assert "Changing votes alone cannot" in nearest_flip(d, rules)
    assert reason in nearest_flip(d, rules)
    assert reason in sentence(d, [], rules)


def test_an_entry_ban_still_allows_keeping_the_old_position():
    d = decision((-1, -1, 0, 0, 0), Action.STAY_OUT, Order.CLOSE, Gate.DAILY_LOSS)
    assert nearest_flip(d, load_rules()) == (
        "The daily loss limit blocks new positions. "
        "If Trend had no view and Carry voted buy, the votes would say BUY."
    )


def outcome(votes, position, entry):
    net = sum(votes)
    if net >= entry:
        return Action.BUY, Order.HOLD if position == 1 else Order.OPEN
    if net <= -entry:
        return Action.SELL, Order.HOLD if position == -1 else Order.OPEN
    if position * net > 0:
        return (Action.BUY if position == 1 else Action.SELL), Order.HOLD
    return Action.STAY_OUT, Order.CLOSE if position else Order.NONE


def apply_sentence(text, votes, position):
    """Read the exact printed changes back, independently of the code that chose them."""
    if text.startswith("If we had bought"):
        bought, sold = text.split(". ")
        assert bought.startswith("If we had bought and ")
        assert sold.startswith("If we had sold and ")
        text = (
            bought.removeprefix("If we had bought and ")
            if position == 1
            else (sold.removeprefix("If we had sold and "))
        )
    else:
        assert text.startswith("If ")
        text = text.removeprefix("If ")
    conditions, action = text.rstrip(".").split(", the votes would say ")
    new = list(votes)
    for condition in conditions.split(" and "):
        factor, wording = condition.split(" ", 1)
        i = FACTORS.index(factor.lower())
        new[i] = {"voted sell": -1, "had no view": 0, "voted buy": 1}[wording]
        assert new[i] != votes[i]
    return tuple(new), Action(action)


def distance(old, new):
    changed = sum(a != b for a, b in zip(old, new, strict=True))
    return changed, abs(sum(old) - sum(new))


@pytest.mark.parametrize("position", [-1, 0, 1])
@pytest.mark.parametrize("entry", [2, 3])
def test_every_flip_is_true_and_minimal_by_brute_force(position, entry):
    rules = with_changes(load_rules(), **{"decision.enter_votes": entry})
    outcomes = {v: outcome(v, position, entry) for v in VOTE_SETS}
    for votes, (action, order) in outcomes.items():
        text = nearest_flip(decision(votes, action, order), rules)
        new, predicted = apply_sentence(text, votes, position)
        assert outcomes[new][0] == predicted != action, (votes, text)
        best = min(distance(votes, v) for v, (a, _) in outcomes.items() if a != action)
        assert distance(votes, new) == best, (votes, text)
