import json
from datetime import date

import pytest

from afterwards import LABEL
from afterwards.backing import NoMatch, backers, count_backers, opening_decisions
from showwork.engine import run
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period
from showwork.types import FACTORS, Action, Decision, Gate, Order

RULES = load_rules()
COLUMNS = ("had_view", "backed", "needed", "against")
# Counted separately from the page's daily decisions, before this code was written.
PUBLISHED = {
    "development": (568, {"trend": 549, "carry": 285, "value": 328, "storm": 15, "crowd": 99}),
    "final": (382, {"trend": 380, "carry": 216, "value": 150, "storm": 13, "crowd": 79}),
}


def opened(*votes):
    net = sum(votes)
    weight = 0.1 if net > 0 else -0.1
    action = Action.BUY if net > 0 else Action.SELL
    return Decision(
        date(2012, 1, 2), "EUR", votes, net, action, Order.OPEN, Gate.OK, "", weight, 0.0, 0.0
    )


def by_factor(counts):
    return {row["factor"]: tuple(row[name] for name in COLUMNS) for row in counts["rows"]}


@pytest.fixture(scope="module", params=PUBLISHED)
def replay(request):
    return replay_period(RULES, request.param)


def test_three_trades_by_hand():
    counts = count_backers(
        [
            opened(1, 1, 0, 0, 0),  # a buy with no vote to spare
            opened(-1, 0, -1, 0, -1),  # a sell with one to spare, so nobody was needed
            opened(1, 1, 1, -1, 0),  # three against one: each of the three was needed
        ],
        enter_votes=2,
    )
    assert counts["trades"] == 3
    # Had a view, backed, needed, voted against.
    assert by_factor(counts) == {
        "trend": (3, 3, 2, 0),
        "carry": (2, 2, 2, 0),
        "value": (2, 2, 1, 0),
        "storm": (1, 0, 0, 1),
        "crowd": (1, 1, 0, 0),
    }
    # Only the first trade had exactly two factors behind it.
    assert [row["with_one_other"] for row in counts["rows"]] == [1, 1, 0, 0, 0]


def test_a_period_without_trades_counts_nothing():
    counts = count_backers([], enter_votes=2)
    assert counts["trades"] == 0
    assert set(by_factor(counts).values()) == {(0, 0, 0, 0)}


def test_the_counts_match_the_published_trades(replay):
    trades, backed = PUBLISHED[replay.period]
    counts = backers(replay, RULES)
    assert counts["trades"] == trades
    assert {name: row[1] for name, row in by_factor(counts).items()} == backed


def test_the_page_file_is_up_to_date(replay):
    file = WEB_DATA / replay.period / "backers.json"
    expected = {"label": LABEL, **backers(replay, RULES)}
    assert json.loads(file.read_text(encoding="utf-8")) == expected


def test_needed_agrees_with_taking_the_vote_away(replay):
    """Remove one factor's vote and add up the rest again, straight from the votes."""
    decisions = opening_decisions(replay.result)
    counts = by_factor(backers(replay, RULES))
    for i, name in enumerate(FACTORS):
        needed = 0
        for decision in decisions:
            side = 1 if decision.weight > 0 else -1
            others = sum(decision.votes) - decision.votes[i]
            needed += side * others < RULES["decision"]["enter_votes"]
        assert needed == counts[name][2]


def test_a_missing_decision_is_not_ignored(replay):
    without_decisions = run(replay.market, replay.votes, RULES, replay.start, replay.end)
    with pytest.raises(NoMatch):
        opening_decisions(without_decisions)
