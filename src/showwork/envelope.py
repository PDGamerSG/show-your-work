"""Fixes, before the final test, what each result will mean and how often that misleads.

The final test is read once, on its last day, from the average yearly return and its 95%
range. The two fans show where a system with no skill, and one that is on target, would end.
"""

from __future__ import annotations

import numpy as np

from showwork.metrics import FIXINGS_A_YEAR, yearly_volatility

PATHS = 4000


def target_yearly(rules: dict) -> float:
    return rules["target"]["monthly"] * 12


def reading(low: float, high: float, rules: dict) -> list[str]:
    """Two sentences from the 95% range of the yearly return. Nothing else is allowed in."""
    if low > 0:
        money = "It made money, more than luck explains."
    elif high < 0:
        money = "It lost money, more than luck explains."
    else:
        money = "We can't tell whether it makes money."
    target = target_yearly(rules)
    if high < target:
        aim = "The target is ruled out."
    elif low > target:
        aim = "It beat the target."
    else:
        aim = "The target is still possible."
    return [money, aim]


def make_paths(daily: np.ndarray, yearly: float, days: int, rules: dict) -> np.ndarray:
    """Made-up futures: blocks of real days, shifted so that their average is `yearly`."""
    settings = rules["evidence"]
    rng = np.random.default_rng(settings["seed"])
    shifted = daily - daily.mean() + yearly / FIXINGS_A_YEAR
    rows = rng.integers(len(shifted), size=PATHS)
    paths = np.empty((PATHS, days))
    for day in range(days):
        paths[:, day] = shifted[rows]
        rows = (rows + 1) % len(shifted)
        jump = rng.random(PATHS) < 1 / settings["bootstrap_block"]
        rows[jump] = rng.integers(len(shifted), size=jump.sum())
    return paths.cumsum(axis=1)


def misreadings(daily: np.ndarray, days: int, rules: dict) -> list[dict]:
    """How often each sentence would appear, for systems whose true return we know."""
    volatility = yearly_volatility(daily)
    worlds = {
        "no skill": 0.0,
        "a Sharpe ratio of 0.5": 0.5 * volatility,
        "exactly on target": target_yearly(rules),
    }
    rows = []
    for name, yearly in worlds.items():
        ends = make_paths(daily, yearly, days, rules)[:, -1] * FIXINGS_A_YEAR / days
        margin = 1.96 * ends.std()
        said = [reading(end - margin, end + margin, rules) for end in ends]
        rows.append(
            {
                "world": name,
                "made_money": np.mean([money.startswith("It made") for money, _ in said]),
                "cannot_tell": np.mean([money.startswith("We can't") for money, _ in said]),
                "target_ruled_out": np.mean([aim.endswith("ruled out.") for _, aim in said]),
            }
        )
    return [{k: v if k == "world" else round(float(v), 3) for k, v in row.items()} for row in rows]


def fans(daily: np.ndarray, days: int, rules: dict) -> dict:
    """Where 95 of 100 paths lie each week, for no skill and for on target."""
    weeks = np.append(np.arange(4, days - 1, 5), days - 1)
    result = {"years": [round((week + 1) / FIXINGS_A_YEAR, 3) for week in weeks]}
    for name, yearly in (("no_skill", 0.0), ("on_target", target_yearly(rules))):
        paths = make_paths(daily, yearly, days, rules)[:, weeks]
        low, high = np.percentile(paths, [2.5, 97.5], axis=0)
        result[name] = {"low": low.round(5).tolist(), "high": high.round(5).tolist()}
    return result


def next_step(verdict: str, fair_share: float) -> str:
    """What a firm would do with the factor. A label only: it never changes a trade."""
    if verdict == "Better than luck" and fair_share > 0:
        return "Advance"
    if verdict == "No better than luck" and fair_share <= 0:
        return "Retire"
    return "Watch"
