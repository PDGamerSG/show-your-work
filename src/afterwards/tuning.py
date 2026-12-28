"""How to make the past look good: 729 mixes of settings, in practice and in the final test.

Our own settings were fixed before the final test. Nothing here may be used to change them,
and because these years have now been used for this, they can never choose settings again.
"""

from __future__ import annotations

from functools import partial
from itertools import product

import numpy as np

from showwork.data import load_market
from showwork.engine import prepare, run
from showwork.evidence import in_batches
from showwork.export import rounded
from showwork.factors import cast_votes
from showwork.metrics import largest_drawdown
from showwork.rules import with_changes
from showwork.study import period_dates, total_return
from showwork.types import Market

PERIODS = ("development", "final")

# The six knobs on the page. The middle value is always ours, so our own mix is the middle one.
KNOBS = {
    "trend.lookbacks": [[10, 42, 126], [21, 63, 252], [42, 126, 504]],
    "carry.min_gap_pct": [0.25, 0.5, 1.0],
    "value.min_gap": [0.025, 0.05, 0.1],
    "storm.ratio": [1.25, 1.5, 2.0],
    "crowd.extreme_pct": [0.8, 0.9, 0.95],
    "decision.enter_votes": [1, 2, 3],
}

# We also tried these two sets. The page must say so, because the knobs are the most dramatic.
OTHER_SETS = {
    "Other look-back periods, a longer or shorter value average, and another exit rule": {
        "trend.lookbacks": [
            [5, 21, 63],
            [21, 63, 126],
            [21, 63, 252],
            [63, 126, 252],
            [63, 252, 504],
        ],
        "carry.min_gap_pct": [0, 0.5, 1.5],
        "value.window": [756, 1260, 2016],
        "storm.ratio": [1.2, 1.5, 1.8],
        "decision.exit_votes": [-1, 0, 1],
    },
    "The stop, the planned loss and the largest position": {
        "sizing.stop_sigmas": [2, 3, 5, 8],
        "sizing.planned_loss": [0.0025, 0.005, 0.01],
        "sizing.position_cap": [0.15, 0.3, 0.6],
    },
}


def mixes(choices: dict[str, list]) -> list[dict]:
    """Every combination. The last setting changes fastest, as in counting."""
    return [dict(zip(choices, values, strict=True)) for values in product(*choices.values())]


def replay_batch(jobs: list[tuple[int, dict]], market: Market, rules: dict) -> list[tuple]:
    """For each numbered mix: return, trades and largest fall, in practice then the final test."""
    ready = prepare(market, rules)
    rows = []
    for number, mix in jobs:
        changed = with_changes(rules, **mix)
        votes = cast_votes(market, changed)
        same_sizes = changed["sizing"] == rules["sizing"]
        row = []
        for period in PERIODS:
            start, end = period_dates(rules, period)
            prepared = ready if same_sizes else None
            result = run(market, votes, changed, start, end, prepared=prepared)
            fall, _, _ = largest_drawdown(result.dates, result.equity)
            row.append((total_return(result), len(result.trades), fall))
        rows.append((number, row))
    return rows


def replay_mixes(market: Market, rules: dict, jobs: list[dict]) -> np.ndarray:
    """[mix, period, (return, trades, largest fall)], in the order of `jobs`."""
    table = np.empty((len(jobs), len(PERIODS), 3))
    work = partial(replay_batch, market=market, rules=rules)
    for batch in in_batches(work, list(enumerate(jobs)), None):
        for number, row in batch:
            table[number] = row
    return table


def place(values: np.ndarray, value: float) -> int:
    """1 for the best. Equal results share the better place."""
    return 1 + int(np.sum(values > value))


def link(first: np.ndarray, second: np.ndarray) -> float:
    """Spearman's rank correlation: 1 if both lists have the same order, 0 for no link."""

    def ranks(values):
        _, position, count = np.unique(values, return_inverse=True, return_counts=True)
        return (np.cumsum(count) - (count - 1) / 2)[position]  # equal values share a rank

    return float(np.corrcoef(ranks(first), ranks(second))[0, 1])


def outcome(practice: np.ndarray, final: np.ndarray) -> dict:
    """What happens to someone who picks the best practice result."""
    order = np.argsort(-practice, kind="stable")
    best = order[0]
    return {
        "mixes": len(practice),
        "best_practice": round(float(practice[best]), 5),
        "its_final": round(float(final[best]), 5),
        "its_place": place(final, final[best]),
        "top_ten_lost": int(np.sum(final[order[:10]] < 0)),
        "link": round(link(practice, final), 3),
    }


def build(rules: dict) -> dict:
    market = load_market(rules, final=True)
    jobs = mixes(KNOBS)
    table = replay_mixes(market, rules, jobs)
    ours = {name: values[1] for name, values in KNOBS.items()}
    others = []
    for name, choices in OTHER_SETS.items():
        returns = replay_mixes(market, rules, mixes(choices))[:, :, 0]
        others.append({"name": name, **outcome(returns[:, 0], returns[:, 1])})
    return {
        "knobs": [{"setting": name, "values": values} for name, values in KNOBS.items()],
        "ours": jobs.index(ours),
        **{
            period: {
                "years": [day.year for day in period_dates(rules, period)],
                "returns": rounded(table[:, i, 0], 5),
                "trades": table[:, i, 1].astype(int).tolist(),
                "falls": rounded(table[:, i, 2], 5),
            }
            for i, period in enumerate(PERIODS)
        },
        "outcome": outcome(table[:, 0, 0], table[:, 1, 0]),
        "other_sets": others,
    }
