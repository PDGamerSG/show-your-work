import json

import numpy as np
import pytest

from lab.signals import both_periods, facts, open_bench, votes_from_net
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.types import CURRENCIES

RULES = load_rules()


def test_a_net_vote_survives_the_trip_through_the_engines_format():
    net = np.zeros((3, len(CURRENCIES)), dtype=int)
    net[0, 0], net[1, 1], net[2, 2] = 2, -3, 5
    assert np.array_equal(votes_from_net(net).vote.sum(axis=2), net)


@pytest.mark.parametrize("wrong", [0.5, 6, np.nan])
def test_anything_that_is_not_a_net_vote_is_refused(wrong):
    with pytest.raises(ValueError, match="whole number"):
        votes_from_net(np.full((2, len(CURRENCIES)), wrong))


def test_our_own_votes_give_our_own_published_result():
    bench = open_bench(RULES)
    for period, result in both_periods(bench, bench.net, enter_votes=2).items():
        summary = json.loads((WEB_DATA / period / "summary.json").read_text(encoding="utf-8"))
        found = facts(result)
        assert found["total_return"] == pytest.approx(summary["total_return"], abs=1e-5)
        assert found["trades"] == summary["trades"]
