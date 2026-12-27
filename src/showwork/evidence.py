"""Replay the five votes without account pauses. All lifts are yearly fractions."""

import multiprocessing
import os
from bisect import bisect_left, bisect_right
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import partial
from itertools import combinations
from math import comb

import numpy as np

from .envelope import next_step
from .rules import with_changes
from .types import FACTORS, Votes

DAYS_PER_YEAR = 252
LINEUP_FAKES = 5


@dataclass(frozen=True)
class Evidence:
    """Rows for the two web files, plus daily dollar changes in lineup order.

    The mean daily interval here excludes account pauses. For the headline
    interval, call block_bootstrap on the headline replay's own returns.
    """

    factors: list[dict]
    lineup: list[dict]
    daily_profit: dict[str, list[list[float]]]
    mean_daily_low: float
    mean_daily_high: float
    mean_daily_p: float


def _rows(market, start, end):
    first = bisect_left(market.dates, start)
    stop = bisect_right(market.dates, end)
    if first >= stop:
        raise ValueError("The study period contains no fixings.")
    return slice(first, stop)


def shift_votes(votes: Votes, factor_index: int, offset: int, rows) -> Votes:
    """Move one factor's votes and readings in time, leaving warm-up rows alone.

    Storm votes against Carry by definition. Its fakes keep that link: the stormy
    days move, and each fake storm votes against Carry's vote on its new day.
    """
    vote = votes.vote.copy()
    reading = votes.reading.copy()
    for array in (vote, reading):
        column = array[rows, :, factor_index]
        array[rows, :, factor_index] = np.roll(column, offset, axis=0)
    if FACTORS[factor_index] == "storm":
        stormy = votes.vote[rows, :, factor_index].any(axis=1)
        moved = np.roll(stormy, offset)[:, None]
        carry = votes.vote[rows, :, FACTORS.index("carry")]
        vote[rows, :, factor_index] = np.where(moved, -carry, 0)
    return Votes(vote, reading)


def offsets(rows: int, rules: dict) -> np.ndarray:
    """Draw without replacement. Use every legal shift if fewer are available."""
    settings = rules["evidence"]
    gap = settings["min_shift"]
    count = settings["fakes"]
    if gap < 1 or count < 1:
        raise ValueError("min_shift and fakes must both be positive.")
    if rows < 2 * gap:
        raise ValueError(f"Need at least {2 * gap} fixings for a shift of {gap}.")
    choices = np.arange(gap, rows - gap + 1)
    rng = np.random.default_rng(settings["seed"])
    return rng.choice(choices, size=min(count, len(choices)), replace=False)


def _engine(market, rules):
    """The real engine, with the work that does not depend on votes done once."""
    from .engine import prepare, run

    return partial(run, prepared=prepare(market, rules))


def lineup_picks(shifts) -> list[int]:
    """Choose the fakes to draw: one from each fifth of the shifts, so no two look alike."""
    groups = np.array_split(np.argsort(shifts), min(LINEUP_FAKES, len(shifts)))
    return [int(group.min()) for group in groups]  # the first one drawn in each group


def _play(market, votes, rules, start, end, *, factors=FACTORS, replay=None):
    replay = replay or _engine(market, rules)
    result = replay(market, votes, rules, start, end, factors=factors, account_limits=False)
    if result.dates != market.dates[_rows(market, start, end)]:
        raise ValueError("Replay dates do not match the study period.")
    return result


def _yearly(result):
    returns = result.returns
    if returns.shape != (len(result.dates),):
        raise ValueError("Expected one net return for each fixing.")
    value = float(np.mean(returns)) * DAYS_PER_YEAR
    if not np.isfinite(value):
        raise ValueError("Replay produced a non-finite return.")
    return value


def _profit(result):
    return np.diff(result.equity, prepend=result.equity[0])


def subsets(market, votes, rules, start, end, *, replay=None):
    """Price all 32 subsets once. Keep the six ledgers needed for comparisons."""
    values = {}
    without = {}
    for size in range(len(FACTORS) + 1):
        for names in combinations(FACTORS, size):
            result = _play(market, votes, rules, start, end, factors=names, replay=replay)
            key = frozenset(names)
            values[key] = _yearly(result)
            if size == len(FACTORS) - 1:
                (missing,) = set(FACTORS) - key
                without[missing] = result
            if size == len(FACTORS):
                full = result
    return values, full, without


def removal(values: dict) -> dict[str, float]:
    """Full yearly return minus the yearly return with each factor removed."""
    full = frozenset(FACTORS)
    return {name: values[full] - values[full - {name}] for name in FACTORS}


def fair_shares(values: dict) -> dict[str, float]:
    """Give each insertion order equal weight using the yearly subset returns."""
    count = len(FACTORS)
    if len(values) != 2**count:
        raise ValueError(f"Fair shares need all {2**count} subset returns.")
    shares = dict.fromkeys(FACTORS, 0.0)
    for group, value in values.items():
        if len(group) == count:
            continue
        # In a random order, each group of this size is equally likely to come first.
        weight = 1 / (count * comb(count - 1, len(group)))
        for name in FACTORS:
            if name not in group:
                shares[name] += weight * (values[group | {name}] - value)
    return shares


def alone(market, votes, rules, start, end, *, replay=None) -> dict[str, float]:
    """Let a single vote open a trade only in these five extra replays."""
    single = with_changes(rules, **{"decision.enter_votes": 1})
    return {
        name: _yearly(_play(market, votes, single, start, end, factors=(name,), replay=replay))
        for name in FACTORS
    }


def _fake_batch(jobs, *, market, votes, rules, start, end, replay=None):
    rows = _rows(market, start, end)
    replay = replay or _engine(market, rules)
    results = []
    for name, index, offset, drawn in jobs:
        shifted = shift_votes(votes, FACTORS.index(name), offset, rows)
        result = _play(market, shifted, rules, start, end, replay=replay)
        profit = _profit(result) if drawn else None
        results.append((name, index, _yearly(result), profit))
    return results


def in_batches(run, jobs, workers):
    """Share the jobs between processor cores. Return one list of results for each batch."""
    if workers is None:
        workers = max(1, (os.cpu_count() or 1) - 2)
    if workers < 1 or not jobs:
        raise ValueError("The fake test needs at least one worker and one factor.")
    workers = min(workers, len(jobs))
    if workers == 1:
        return [run(jobs)]
    # Send the market once per batch. Interleave jobs to spread slow factors out.
    chunks = [jobs[i::workers] for i in range(workers)]
    context = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(max_workers=workers, mp_context=context) as pool:
        return list(pool.map(run, chunks))


def fakes(market, votes, rules, start, end, without, *, replay=None, workers=None):
    """Return all yearly fake lifts and up to five daily dollar differences per factor.

    Pass the omitted-factor ledgers from subsets as 'without'. A smaller mapping
    tests only those factors. A custom replay must be picklable for multiple workers.
    """
    rows = _rows(market, start, end)
    shifts = offsets(rows.stop - rows.start, rules)
    picks = lineup_picks(shifts)
    jobs = [(name, i, shift, i in picks) for name in without for i, shift in enumerate(shifts)]
    run = partial(
        _fake_batch, market=market, votes=votes, rules=rules, start=start, end=end, replay=replay
    )
    lifts = {name: np.empty(len(shifts)) for name in without}
    daily = {
        name: np.empty((min(LINEUP_FAKES, len(shifts)), len(r.dates)))
        for name, r in without.items()
    }
    for batch in in_batches(run, jobs, workers):
        for name, index, value, profit in batch:
            lifts[name][index] = value
            if profit is not None:
                daily[name][picks.index(index)] = profit
    for name, base in without.items():
        lifts[name] -= _yearly(base)
        daily[name] -= _profit(base)
    return lifts, daily


def block_bootstrap(columns, rules):
    """Return lower and upper 95% bounds and one-sided p-values for daily means.

    Each row is a day. All columns follow the same path in each draw.
    """
    data = np.asarray(columns, dtype=float)
    if data.ndim == 1:
        data = data[:, None]
    if data.ndim != 2 or not data.size or not np.isfinite(data).all():
        raise ValueError("Bootstrap needs a nonempty table of finite daily returns.")
    settings = rules["evidence"]
    draws = settings["bootstrap_draws"]
    block = settings["bootstrap_block"]
    if draws < 1 or block < 1:
        raise ValueError("Bootstrap draws and mean block length must be at least one.")
    rng = np.random.default_rng(settings["seed"])
    days = len(data)
    row = rng.integers(days, size=draws)
    sums = data[row]
    for _ in range(1, days):
        row = (row + 1) % days
        restart = rng.random(draws) < 1 / block
        row[restart] = rng.integers(days, size=restart.sum())
        sums += data[row]
    means = sums / days
    low, high = np.percentile(means, [2.5, 97.5], axis=0)
    observed = data.mean(axis=0)
    # Subtracting the observed mean puts the null distribution at zero.
    null = means - observed
    p = (1 + np.count_nonzero(null >= observed, axis=0)) / (draws + 1)
    return low, high, p


def holm(p_values):
    """Correct for all chances to get lucky, preserving the input order."""
    p = np.asarray(p_values, dtype=float)
    if p.ndim != 1 or not np.all((p >= 0) & (p <= 1)):
        raise ValueError("Expected a list of p-values between zero and one.")
    order = np.argsort(p)
    adjusted = np.empty_like(p)
    scaled = p[order] * np.arange(len(p), 0, -1)
    adjusted[order] = np.minimum(1, np.maximum.accumulate(scaled))
    return adjusted


def fake_rank(real, lifts):
    """Count only strict wins. Include the real result once in the upper tail."""
    lifts = np.asarray(lifts)
    if lifts.ndim != 1 or not lifts.size or not np.isfinite(lifts).all() or not np.isfinite(real):
        raise ValueError("The fake rank needs finite real and fake lifts.")
    beaten = int(np.count_nonzero(lifts < real))
    return beaten, (1 + len(lifts) - beaten) / (1 + len(lifts))


def best_year(dates, difference) -> tuple[int, float | None]:
    """The year that added most to a factor's gain, and its share of the whole gain."""
    years = np.array([day.year for day in dates])
    totals = {int(year): float(difference[years == year].sum()) for year in np.unique(years)}
    best = max(totals, key=totals.get)
    whole = float(difference.sum())
    return best, totals[best] / whole if whole > 0 else None


def verdict(p_holm, real, fake_median):
    if p_holm <= 0.05:
        return "Better than luck"
    if real <= fake_median:
        return "No better than luck"
    return "Can't tell"


_QUESTIONS = {
    "trend": (
        "Has it been rising?",
        "News and money move through markets slowly, so a move often carries on for months.",
    ),
    "carry": (
        "Does it pay more interest than the dollar?",
        "Holders earn the interest gap, and are paid for the risk of a sudden fall.",
    ),
    "value": (
        "Is it cheap after inflation?",
        "When one country's prices look far too low, trade slowly pulls its currency back up.",
    ),
    "storm": (
        "Is the market panicking?",
        "High-interest currencies can crash in a panic, so Storm cancels Carry's vote then.",
    ),
    "crowd": (
        "Is a crowded bet breaking up?",
        "When everyone holds the same bet and some start to leave, the rest must sell to follow.",
    ),
}


def _factor_rows(vote, values, singles, lifts, bounds, best):
    real = removal(values)
    shares = fair_shares(values)
    low, high, p = bounds
    ranks = [fake_rank(real[name], lifts[name]) for name in FACTORS]
    corrected = holm([raw for _, raw in ranks])
    removal_p = holm(p)
    rows = []
    for i, name in enumerate(FACTORS):
        question, reason = _QUESTIONS[name]
        beaten, raw = ranks[i]
        median, upper = np.percentile(lifts[name], [50, 95])
        rows.append(
            {
                "factor": name,
                "name": name.title(),
                "question": question,
                "reason": reason,
                "removal_lift": real[name],
                "removal_low": float(low[i] * DAYS_PER_YEAR),
                "removal_high": float(high[i] * DAYS_PER_YEAR),
                "removal_p_holm": float(removal_p[i]),
                "fair_share": shares[name],
                "alone": singles[name],
                "fakes_beaten": beaten,
                "fakes": len(lifts[name]),
                "p_raw": raw,
                "p_holm": float(corrected[i]),
                "fake_median": float(median),
                "fake_p95": float(upper),
                "best_year": best[i][0],
                "best_year_share": best[i][1],
                "votes_cast": float(np.mean(vote[:, :, i] != 0)),
                "verdict": (word := verdict(corrected[i], real[name], median)),
                "next_step": next_step(word, shares[name]),
            }
        )
    return rows


def _lineups(full, without, lifts, fake_profit, seed):
    rng = np.random.default_rng(seed)
    dates = [day.isoformat() for day in full.dates]
    daily = {}
    rows = []
    for name in FACTORS:
        real = _profit(full) - _profit(without[name])
        series = np.vstack((real, fake_profit[name]))
        order = rng.permutation(len(series))
        mixed = series[order]
        daily[name] = mixed.tolist()
        rows.append(
            {
                "factor": name,
                "dates": dates,
                "curves": mixed.cumsum(axis=1).tolist(),
                "real_index": order.tolist().index(0),
                "all_fakes": lifts[name].tolist(),
            }
        )
    return rows, daily


def study(market, votes, rules, start, end, *, replay=None, workers=None) -> Evidence:
    """Run the factor tests on all fixing days from start through end."""
    rows = _rows(market, start, end)
    values, full, without = subsets(market, votes, rules, start, end, replay=replay)
    singles = alone(market, votes, rules, start, end, replay=replay)
    lifts, fake_profit = fakes(
        market, votes, rules, start, end, without, replay=replay, workers=workers
    )

    returns = full.returns
    differences = [returns - without[name].returns for name in FACTORS]
    low, high, p = block_bootstrap(np.column_stack([returns, *differences]), rules)
    bounds = low[1:], high[1:], p[1:]
    best = [best_year(full.dates, difference) for difference in differences]
    factors = _factor_rows(votes.vote[rows], values, singles, lifts, bounds, best)
    lineup, daily = _lineups(full, without, lifts, fake_profit, rules["evidence"]["seed"])
    return Evidence(factors, lineup, daily, float(low[0]), float(high[0]), float(p[0]))
