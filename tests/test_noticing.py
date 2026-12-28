import json

import numpy as np
import pytest

from afterwards import LABEL
from afterwards.noticing import DRAWS, PERIODS, block_rows, lower_ends, redrawn_means, share_noticed
from showwork.evidence import block_bootstrap
from showwork.export import WEB_DATA
from showwork.rules import load_rules
from showwork.study import replay_period

RULES = load_rules()
PERIOD_NAMES = ("development", "final")


def published(period):
    path = WEB_DATA / period / "noticing.json"
    return json.loads(path.read_text(encoding="utf-8"))


def test_blocks_fill_the_period_exactly():
    starts, lengths = block_rows(np.random.default_rng(1), 250, 10, 50)
    assert (lengths.sum(axis=1) == 250).all()
    assert (lengths >= 0).all()
    assert starts.min() >= 0 and starts.max() < 250


def test_a_flat_period_keeps_its_average():
    means = redrawn_means(np.full(300, 0.001), 10, 20, np.random.default_rng(1))
    assert means == pytest.approx(np.full(20, 0.001))


@pytest.mark.parametrize("period", PERIOD_NAMES)
def test_our_faster_redraw_agrees_with_the_published_one(period):
    daily = replay_period(RULES, period).result.returns
    low, high, _ = block_bootstrap(daily, RULES)
    means = redrawn_means(
        daily, RULES["evidence"]["bootstrap_block"], 9999, np.random.default_rng(3)
    )
    width = high[0] - low[0]
    assert np.percentile(means, 2.5) == pytest.approx(low[0], abs=0.05 * width)
    assert np.percentile(means, 97.5) == pytest.approx(high[0], abs=0.05 * width)


@pytest.mark.parametrize("period", PERIOD_NAMES)
def test_the_published_file(period):
    page = published(period)
    assert page["label"] == LABEL
    assert (page["periods"], page["draws"]) == (PERIODS, DRAWS)
    shares = [row["noticed"] for row in page["rows"]]
    assert shares == sorted(shares)  # a bigger profit is never harder to notice
    assert shares[0] < 0.05  # with no profit at all, the test rarely says yes
    # A smaller run must land close to the published one.
    ends = lower_ends(replay_period(RULES, period).result.returns, RULES["evidence"], 150, 399)
    assert share_noticed(ends, page["needed"]) == pytest.approx(page["often"], abs=0.12)
    assert share_noticed(ends, page["target"]["edge"]) > 0.95
