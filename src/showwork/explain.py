"""Plain descriptions of the readings, the decision and the nearest change of mind."""

from functools import cache
from itertools import product
from math import expm1, isfinite

from showwork.types import FACTORS, Action, Decision, Gate, Order

NAMES = {
    "EUR": "euro",
    "JPY": "yen",
    "GBP": "British pound",
    "CHF": "Swiss franc",
    "AUD": "Australian dollar",
    "NZD": "New Zealand dollar",
    "CAD": "Canadian dollar",
    "SEK": "Swedish krona",
    "NOK": "Norwegian krone",
}
RISK = {
    Gate.MISSING_PRICE: "There is no price for this fixing.",
    Gate.RETIRED: "The overall loss limit has stopped trading for good.",
    Gate.DRAWDOWN_PAUSE: "The loss from the peak has paused trading.",
    Gate.MONTHLY_LOSS: "The monthly loss limit blocks new positions.",
    Gate.DAILY_LOSS: "The daily loss limit blocks new positions.",
    Gate.COOLING_OFF: "We are waiting after a stop.",
    Gate.NO_ROOM: "The exposure limits leave too little room for this trade.",
    Gate.CUT_TO_FIT: "The exposure limits cut the size of this trade.",
    Gate.STOP_LOSS: "The price hit the stop, so we must close.",
}
NUMBERS = ("zero", "one", "two", "three", "four", "five")


def reading_text(factor: str, reading: float, vote: int) -> str:
    if factor not in FACTORS:
        raise ValueError(f"Unknown factor: {factor}")
    if reading is None or not isfinite(reading):
        return "No current reading"
    if factor == "trend":
        if not vote:
            return "No direction won a majority"
        direction = "Up" if vote > 0 else "Down"
        return f"{direction} over {abs(int(reading))} of 3 periods"
    if factor == "carry":
        if reading == 0:
            return "Pays the same as the dollar"
        side = "more" if reading > 0 else "less"
        return f"Pays {abs(reading):.2f}% {side} than the dollar"
    if factor == "value":
        if reading == 0:
            return "At its five-year average"
        side = "above" if reading > 0 else "below"
        gap = expm1(reading)  # the vote uses a log gap, people read ordinary percentages
        return f"{abs(gap):.2%} {side} its five-year average after inflation"
    if factor == "storm":
        # The line is 1.5, so a plain "1.50" would hide which side the reading is on.
        digits = 4 if round(reading, 2) == 1.5 else 2
        return f"Moves are {reading:.{digits}f} times normal"
    change = {1: " and has since risen", -1: " and has since fallen", 0: ""}
    return f"Four reports ago, the net position ranked at {reading:.1%}{change[vote]}"


def _tally(votes):
    parts = []
    for vote, singular, plural in (
        (1, "says buy", "say buy"),
        (-1, "says sell", "say sell"),
        (0, "has no view", "have no view"),
    ):
        count = votes.count(vote)
        if count:
            subject = NUMBERS[count]
            if not parts:
                subject += " factor" if count == 1 else " factors"
            parts.append(f"{subject} {singular if count == 1 else plural}")
    return ", ".join(parts).capitalize() + "."


def sentence(decision: Decision, readings, rules: dict) -> str:
    """Summarise the recorded votes. The individual readings are shown alongside this."""
    verb = "STAY OUT of" if decision.action == Action.STAY_OUT else decision.action
    result = f"{verb} the {NAMES[decision.currency]}. {_tally(decision.votes)}"
    return f"{result} {_because(decision, rules)}"


def _because(decision, rules):
    """The one thing that settled it: the risk check, the open position or the votes."""
    order, gate = decision.order, decision.gate
    if order == Order.CLOSE:
        if gate == Gate.STOP_LOSS:
            return RISK[gate]
        if gate in (Gate.RETIRED, Gate.DRAWDOWN_PAUSE):
            return f"{RISK[gate]} We must close the open position."
        closing = "The vote no longer backs the open position, so we close it."
        return closing if gate == Gate.OK else f"{closing} {RISK[gate]}"
    if order == Order.RESIZE:
        return (
            "The vote still backs the open position. We halve it, because the balance has fallen "
            "too far from its best."
        )
    if order == Order.HOLD:
        return "The vote still backs the open position."
    if gate != Gate.OK:
        return RISK[gate]
    needed = NUMBERS[rules["decision"]["enter_votes"]]
    if order == Order.OPEN:
        return f"That reaches the net {needed} we need to open a position."
    return f"We need a net {needed} to open a position."


# Storm either has no view or opposes Carry, so some sets of five votes can never happen.
POSSIBLE_VOTES = [
    (trend, carry, value, storm, crowd)
    for trend, carry, value, crowd in product((0, 1, -1), repeat=4)
    for storm in sorted({0, -carry})
]


@cache
def _nearest(votes, buy, sell, targets):
    """The possible vote set that gives a wanted answer with the fewest factors changed."""

    def answer(other):
        net = sum(other)
        return Action.BUY if net >= buy else Action.SELL if net <= sell else Action.STAY_OUT

    def distance(other):
        changed = sum(a != b for a, b in zip(votes, other, strict=True))
        return changed, abs(sum(votes) - sum(other))

    nearest = min((v for v in POSSIBLE_VOTES if answer(v) in targets), key=distance)
    changes = [(f, new) for f, old, new in zip(FACTORS, votes, nearest, strict=True) if old != new]
    return changes, answer(nearest)


def _flip(decision, rules, side, prefix=""):
    entry = rules["decision"]["enter_votes"]
    keep = rules["decision"]["exit_votes"] + 1
    buy = keep if side == 1 else entry
    sell = -keep if side == -1 else -entry

    if decision.action != Action.STAY_OUT:
        targets = (Action.STAY_OUT,)
    elif decision.gate == Gate.OK:
        targets = (Action.BUY, Action.SELL)
    elif side:
        # An entry ban can still allow the existing position to stay open.
        targets = (Action.BUY if side > 0 else Action.SELL,)
    else:
        return "Changing votes alone cannot open a position."

    changes, action = _nearest(decision.votes, buy, sell, targets)
    wording = {-1: "voted sell", 0: "had no view", 1: "voted buy"}
    condition = " and ".join(f"{name.title()} {wording[vote]}" for name, vote in changes)
    return f"If {prefix}{condition}, the votes would say {action}."


def nearest_flip(decision: Decision, rules: dict) -> str:
    """Change the fewest factors, then move the net vote as little as possible.

    Only votes that the rules can produce are suggested.
    """
    risk = "" if decision.gate == Gate.OK else RISK[decision.gate] + " "
    if decision.gate in (Gate.MISSING_PRICE, Gate.RETIRED, Gate.DRAWDOWN_PAUSE, Gate.STOP_LOSS):
        return risk + "Changing votes alone cannot change this decision."
    if decision.order in (Order.HOLD, Order.RESIZE):
        side = 1 if decision.action == Action.BUY else -1
    elif decision.order == Order.CLOSE:
        # A close records no previous side. At a tie either side could have been open.
        if abs(decision.net_votes) <= rules["decision"]["exit_votes"]:
            bought = _flip(decision, rules, 1, "we had bought and ")
            sold = _flip(decision, rules, -1, "we had sold and ")
            return f"{risk}{bought} {sold}"
        side = -1 if decision.net_votes > 0 else 1
    else:
        side = 0
    return risk + _flip(decision, rules, side)
