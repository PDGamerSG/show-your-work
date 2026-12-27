"""Run with 'uv run python tools/check_evidence.py'. Uses only made-up prices."""

from datetime import date, timedelta
from math import sqrt
from types import SimpleNamespace

import numpy as np

from showwork.evidence import fake_rank, fakes, offsets, removal, subsets
from showwork.rules import load_rules
from showwork.types import FACTORS, Votes


def replay(market, votes, rules, start, end, *, factors, account_limits):
    """A one-day bet on one currency. Decide today, fill tomorrow, earn the next move."""
    selected = [FACTORS.index(name) for name in factors]
    net = votes.vote[:, 0, selected].sum(axis=1)
    side = np.where(abs(net) >= rules["decision"]["enter_votes"], np.sign(net), 0)
    returns = np.zeros(len(net))
    returns[2:] = side[:-2] * market.moves[2:]
    equity = 1_000_000 * np.cumprod(1 + returns)
    return SimpleNamespace(dates=market.dates, returns=returns, equity=equity)


def trial(market, votes, rules):
    args = market, votes, rules, market.dates[0], market.dates[-1]
    values, _, without = subsets(*args, replay=replay)
    real = removal(values)["trend"]
    baseline = {"trend": without["trend"]}
    lifts, _ = fakes(*args, baseline, replay=replay, workers=1)
    _, p = fake_rank(real, lifts["trend"])
    return real, p


def calibrate(runs, days, rules):
    rng = np.random.default_rng(rules["evidence"]["seed"])
    dates = tuple(date(2005, 1, 1) + timedelta(days=i) for i in range(days))
    noise_passes = positive_lifts = best_possible = 0
    minimum = 1 / (len(offsets(days, rules)) + 1)
    for _ in range(runs):
        market = SimpleNamespace(dates=dates, moves=rng.normal(0, 0.005, days))
        vote = rng.integers(-1, 2, size=(days, 1, len(FACTORS)), dtype=np.int8)
        lift, p = trial(market, Votes(vote, vote.astype(float)), rules)
        noise_passes += p <= 0.05
        positive_lifts += lift > 0

        # Keep the same market and four other votes. Give only Trend the answer.
        vote[:-2, 0, 0] = np.sign(market.moves[2:])
        _, p = trial(market, Votes(vote, vote.astype(float)), rules)
        best_possible += p == minimum
    return noise_passes, positive_lifts, best_possible


def rate(label, hits, runs):
    # Wilson's interval stays informative even when every run passes.
    z = 1.96
    p = hits / runs
    centre = (hits + z**2 / 2) / (runs + z**2)
    margin = z * sqrt(runs * p * (1 - p) + z**2 / 4) / (runs + z**2)
    print(
        f"{label}  {hits}/{runs} = {p:.1%}  "
        f"(95% range {centre - margin:.1%} to {centre + margin:.1%})"
    )


if __name__ == "__main__":
    rules = load_rules()
    runs = 400
    days = 1512
    count = len(offsets(days, rules))
    print(f"{runs} synthetic markets, {days} days each, {count} shifts per vote.")
    print("One factor at a time, before Holm. Ranges show uncertainty from simulation.")
    passed, positive, best = calibrate(runs, days, rules)
    rate("Random vote gets p at or below 0.05", passed, runs)
    rate("Random vote raises yearly return", positive, runs)
    rate(f"Vote that sees the future gets p = {1 / (count + 1):.3f}", best, runs)
