"""Other people's rules: 66 textbook rules and two that learn, traded with our engine and costs.

The list was written before any result was seen, and nothing was added or dropped afterwards.
We choose on practice and judge on the final test. Both periods had been used before, so
nothing here can prove an edge.
"""

from __future__ import annotations

import numpy as np

from afterwards.tuning import link, place
from lab import PERIODS
from lab.families import FAMILIES, Rule, fixed_rules
from lab.learned import learned_rules, rank_link, ranked
from lab.signals import Bench, both_periods, facts, open_bench
from showwork.factors import cast_votes
from showwork.study import period_dates, total_return
from showwork.types import CURRENCIES, Result

DRAWS = 9999
CHECK_DRAWS = 999
CHECK_TRIALS = 1000
HOLD = 21  # fixings that a made-up signal is held in the check of the luck test

Replays = dict[str, Result]


def replay(bench: Bench, rules: list[Rule]) -> list[Replays]:
    """Trade every rule in both periods. One vote is enough to open a position."""
    return [both_periods(bench, rule.signal) for rule in rules]


def row(replays: Replays, retire: float) -> dict:
    """The table's numbers. `closed` means that it reached the overall loss limit and stopped."""
    found = {}
    for period, result in replays.items():
        fall = float((result.equity / np.maximum.accumulate(result.equity)).min()) - 1
        found[period] = {**facts(result), "closed": fall <= -retire}
    return found


# Choose on practice, judge on the final test


def outcome(practice: np.ndarray, final: np.ndarray) -> dict:
    """What happens to someone who picks the best practice result."""
    order = np.argsort(-practice, kind="stable")
    best = int(order[0])
    return {
        "tries": len(practice),
        "best": best,
        "its_place": place(final, final[best]),
        "top_ten_made": int(np.sum(final[order[:10]] > 0)),
        "made": [int(np.sum(practice > 0)), int(np.sum(final > 0))],
        "middle": [round(float(np.median(values)), 5) for values in (practice, final)],
        "link": round(link(practice, final), 3),
    }


def family_rows(rules: list[Rule], practice: np.ndarray, final: np.ndarray) -> list[dict]:
    """The middle result of each family, which no lucky member can lift."""
    rows = []
    for family, (name, about) in FAMILIES.items():
        members = [i for i, rule in enumerate(rules) if rule.family == family]
        rows.append(
            {
                "id": family,
                "name": name,
                "about": about,
                "rules": len(members),
                "middle": [round(float(np.median(v[members])), 5) for v in (practice, final)],
                "made": [int(np.sum(v[members] > 0)) for v in (practice, final)],
            }
        )
    return rows


# A new winner every January


def yearly(replays: Replays) -> tuple[list[int], np.ndarray]:
    """The return of each calendar year. The final test starts again with a fresh account."""
    years, returns = [], []
    for period in PERIODS:
        result = replays[period]
        start = result.equity[0]
        calendar = np.array([day.year for day in result.dates])
        for year in np.unique(calendar):
            end = result.equity[np.flatnonzero(calendar == year)[-1]]
            years.append(int(year))
            returns.append(end / start - 1)
            start = end
    return years, np.array(returns)


def grow(returns: np.ndarray) -> np.ndarray:
    """Years after each other, along the last axis."""
    return np.prod(1 + returns, axis=-1) - 1


def every_january(years: list[int], table: np.ndarray, ours: np.ndarray) -> dict:
    """Each January, take the rule with the best record so far and use it for that year.

    `table` is [rule, year]. Equal records go to the rule that comes first in the list.
    """
    picks, links = [], []
    for y in range(1, len(years)):
        record = grow(table[:, :y])
        chosen = int(np.argmax(record))
        this_year = table[:, y]
        links.append(link(record, this_year))
        picks.append(
            {
                "year": years[y],
                "rule": chosen,
                "record": round(float(record[chosen]), 5),
                "made": round(float(this_year[chosen]), 5),
                "place": place(this_year, this_year[chosen]),
                "middle": round(float(np.median(this_year)), 5),
                "ours": round(float(ours[y]), 5),
            }
        )
    totals = grow(table[:, 1:])
    best = int(np.argmax(totals))
    return {
        "picks": picks,
        "total": round(float(grow(np.array([pick["made"] for pick in picks]))), 5),
        "ours": round(float(grow(ours[1:])), 5),
        "middle": round(float(np.median(totals)), 5),
        "best": {"rule": best, "total": round(float(totals[best]), 5)},
        "different_rules": len({pick["rule"] for pick in picks}),
        "beat_middle": sum(pick["made"] > pick["middle"] for pick in picks),
        "link": round(float(np.mean(links)), 3),
    }


# Could the best one be luck?


def day_counts(days: int, draws: int, block: int, seed: int) -> np.ndarray:
    """How often each day is used in each redrawn history: [draws, days], stationary bootstrap.

    A history is made of runs of days next to each other. A run ends with chance 1 / block, so
    runs are `block` days long on average. After the last day comes the first one.
    """
    rng = np.random.default_rng(seed)
    counts = np.empty((draws, days), dtype=np.float32)
    step = np.arange(days)
    for i in range(draws):
        starts = rng.random(days) < 1 / block
        starts[0] = True
        run = np.cumsum(starts) - 1
        first = np.flatnonzero(starts)
        source = (rng.integers(days, size=len(first))[run] + step - first[run]) % days
        counts[i] = np.bincount(source, minlength=days)
    return counts


def reality_check(returns: np.ndarray, counts: np.ndarray) -> dict:
    """White's reality check for daily returns [days, rules]. Every rule sees the same redrawn days.

    The question is whether the best average day is above zero, which is what cash gives here.
    The main version is studentised: each average is divided by its own bootstrap standard error,
    so a wild rule and a calm one count alike. Every rule is recentred on its own average
    (Hansen's upper version). That is careful: many bad rules in the list make it harder to pass.
    The plain version compares the averages as they are.
    """
    days = len(returns)
    mean = returns.mean(axis=0)
    lucky = counts @ (returns - mean).astype(np.float32) / days  # averages with no skill at all
    error = lucky.std(axis=0)
    usable = error > 0  # a rule that never traded cannot win
    score = np.divide(mean, error, out=np.full_like(mean, -np.inf), where=usable)
    best = int(np.argmax(score))
    scaled = (lucky[:, usable] / error[usable]).max(axis=1)

    def p(null, observed):
        return float((1 + np.count_nonzero(null >= observed)) / (len(null) + 1))

    return {
        "best": best,
        "score": round(float(score[best]), 3),
        "luck_middle": round(float(np.median(scaled)), 3),
        "luck_95": round(float(np.percentile(scaled, 95)), 3),
        "p": round(p(scaled, score[best]), 4),
        "p_alone": round(p(lucky[:, best] / error[best], score[best]), 4),
        "p_plain": round(p(lucky.max(axis=1), mean.max()), 4),
    }


def false_alarms(moves: np.ndarray, tries: int, trials: int, counts: np.ndarray, seed: int) -> dict:
    """How often signals with no skill pass the test. A fair test at 0.05 passes about 5%.

    Each trial draws `tries` signals at random, -1, 0 or 1 for each currency, and holds them for
    21 fixings. They earn the real daily price moves, before costs.
    """
    rng = np.random.default_rng(seed)
    whole = len(moves) // HOLD
    blocks = moves[: whole * HOLD].reshape(whole, HOLD, -1)
    counts = counts[:, : whole * HOLD]
    if counts.shape[1] != whole * HOLD:
        raise ValueError("The redrawn histories are shorter than the made-up ones")
    passed = {"p": 0, "p_plain": 0}
    for _ in range(trials):
        signal = rng.integers(-1, 2, size=(whole, blocks.shape[2], tries))
        found = reality_check((blocks @ signal).reshape(whole * HOLD, tries), counts)
        for version in passed:
            passed[version] += found[version] <= 0.05
    return {
        "trials": trials,
        "passed": round(passed["p"] / trials, 4),
        "passed_plain": round(passed["p_plain"] / trials, 4),
    }


def luck(bench: Bench, period: str, replays: list[Replays], trials: int = CHECK_TRIALS) -> dict:
    settings = bench.rules["evidence"]
    returns = np.column_stack([both[period].returns for both in replays])
    block, seed = settings["bootstrap_block"], settings["seed"]
    found = reality_check(returns, day_counts(len(returns), DRAWS, block, seed))
    if trials:
        rows = bench.rows(period)
        price = bench.market.price
        moves = price[rows][1:] / price[rows][:-1] - 1
        moves = moves[: len(moves) // HOLD * HOLD]
        counts = day_counts(len(moves), CHECK_DRAWS, block, seed)
        found["check"] = false_alarms(moves, returns.shape[1], trials, counts, seed)
    return found


# Everything the page shows


def comparisons(bench: Bench) -> list[Rule]:
    """Plain choices that are not part of the search."""
    everything = np.ones((len(bench.market.dates), len(CURRENCIES)), dtype=int)
    return [
        Rule("plain", "Always buy all nine", everything),
        Rule("plain", "Always sell all nine", -everything),
        Rule("plain", "Our five votes, nothing learned", ranked(bench.market, bench.net)),
    ]


def build(bench: Bench, *, trials: int = CHECK_TRIALS) -> dict:
    market, rules = bench.market, bench.rules
    fixed = fixed_rules(market, rules["decision"]["max_stale_days"])
    learned, scores = learned_rules(market, cast_votes(market, rules))
    listed = fixed + learned
    replays = replay(bench, listed)
    ours = both_periods(bench, bench.net, enter_votes=2)
    practice, final = (
        np.array([total_return(both[period]) for both in replays]) for period in PERIODS
    )
    our_returns = [total_return(ours[period]) for period in PERIODS]
    plain = comparisons(bench)
    retire = rules["limits"]["retire_drawdown"]
    years, our_years = yearly(ours)
    table = np.array([yearly(both)[1] for both in replays])
    scores["Our five votes, nothing learned"] = bench.net.astype(float)
    spans = {period: bench.rows(period) for period in PERIODS}
    return {
        "years": {period: [day.year for day in period_dates(rules, period)] for period in PERIODS},
        "loss_limit": retire,
        "families": family_rows(listed, practice, final),
        "rules": [
            {"family": rule.family, "name": rule.name, **row(both, retire)}
            for rule, both in zip(listed, replays, strict=True)
        ],
        "outcome": outcome(practice, final),
        "ours": {
            **row(ours, retire),
            "place": [
                place(values, value)
                for values, value in zip((practice, final), our_returns, strict=True)
            ],
        },
        "plain": [
            {"name": rule.name, **row(both, retire)}
            for rule, both in zip(plain, replay(bench, plain), strict=True)
        ],
        "januaries": every_january(years, table, our_years),
        "luck": {period: luck(bench, period, replays, trials) for period in PERIODS},
        "forecasts": [
            {
                "name": name,
                "link": [
                    round(rank_link(market, score, spans[period].start, spans[period].stop), 3)
                    for period in PERIODS
                ],
            }
            for name, score in scores.items()
        ],
    }


def page(rules: dict) -> dict:
    return build(open_bench(rules))
