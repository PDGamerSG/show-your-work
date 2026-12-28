"""How good would the system have to be before a test this long could notice?

"We can't tell" can mean two things: there is nothing to find, or the test is too short to find
it. So we take our own daily ups and downs, remove their average, add a known yearly profit, and
redraw the whole period many times. Then we count how often our own test would have said "above
zero": the lower end of its 95% range is over zero.

The profit is one we pick, never our own result. Judging a test by its own result only repeats it.

Adding a steady profit moves each redrawn average and its range by the same amount. So one set of
redrawn periods answers for every size of profit.
"""

from __future__ import annotations

import numpy as np

from showwork.metrics import FIXINGS_A_YEAR
from showwork.study import Replay

PERIODS = 1000  # redrawn histories
DRAWS = 999  # redraws of each one, for its own 95% range
EDGES = tuple(round(0.005 * step, 3) for step in range(11))  # 0% to 5% a year
OFTEN = 0.8  # the usual bar for "would probably notice"


def block_rows(rng, days: int, block: int, draws: int) -> tuple[np.ndarray, np.ndarray]:
    """Random blocks that fill `days` rows: where each one starts, and how many rows it gives.

    Block lengths are random with the given mean, as in the published test.
    """
    blocks = int(days / block * 1.5) + 40
    lengths = rng.geometric(1 / block, size=(draws, blocks))
    ends = np.minimum(np.cumsum(lengths, axis=1), days)
    if (ends[:, -1] < days).any():
        raise ValueError("Too few blocks to fill the period.")
    lengths = np.diff(ends, axis=1, prepend=0)
    return rng.integers(days, size=(draws, blocks)), lengths


def redrawn_means(values: np.ndarray, block: int, draws: int, rng) -> np.ndarray:
    """The average of each redrawn period. Blocks run on from the last day to the first."""
    days = len(values)
    starts, lengths = block_rows(rng, days, block, draws)
    # A running total over the period, repeated, gives any block's sum with one subtraction.
    laps = int(lengths.max() // days) + 2
    running = np.concatenate(([0.0], np.cumsum(np.tile(values, laps))))
    return (running[starts + lengths] - running[starts]).sum(axis=1) / days


def one_history(values: np.ndarray, block: int, rng) -> np.ndarray:
    starts, lengths = block_rows(rng, len(values), block, 1)
    rows = [np.arange(s, s + n) for s, n in zip(starts[0], lengths[0], strict=True) if n]
    return values[np.concatenate(rows) % len(values)]


def lower_ends(daily: np.ndarray, settings: dict, periods: int, draws: int) -> np.ndarray:
    """For each redrawn period with no edge, the lower end of its 95% range. In profit a year."""
    rng = np.random.default_rng(settings["seed"])
    block = settings["bootstrap_block"]
    nothing = daily - daily.mean()
    ends = np.empty(periods)
    for i in range(periods):
        history = one_history(nothing, block, rng)
        ends[i] = np.percentile(redrawn_means(history, block, draws, rng), 2.5)
    return ends * FIXINGS_A_YEAR


def share_noticed(ends: np.ndarray, edge: float) -> float:
    return round(float((ends + edge > 0).mean()), 3)


def noticing(replay: Replay, rules: dict, periods: int = PERIODS, draws: int = DRAWS) -> dict:
    daily = replay.result.returns
    ends = lower_ends(daily, rules["evidence"], periods, draws)
    target = round(rules["target"]["monthly"] * 12, 4)
    return {
        "periods": periods,
        "draws": draws,
        "years": round(len(daily) / FIXINGS_A_YEAR, 1),
        "often": OFTEN,
        # The smallest yearly profit that the test would have noticed that often.
        "needed": round(float(-np.quantile(ends, 1 - OFTEN)), 4),
        "target": {"edge": target, "noticed": share_noticed(ends, target)},
        "rows": [{"edge": edge, "noticed": share_noticed(ends, edge)} for edge in EDGES],
    }
