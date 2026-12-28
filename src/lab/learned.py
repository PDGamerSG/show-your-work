"""Two rules that learn. Every January a ridge model is fitted again on earlier years only.

The question it learns: which currencies earn more than the average of the nine over the next
month? It then buys the three highest forecasts and sells the three lowest, once a month.
Storm's reading is the same for all nine, so it cannot change that order. Its vote can.
"""

from __future__ import annotations

import numpy as np

from afterwards.tuning import link
from lab.families import MONTH, Rule, best_against_worst, held, looks
from showwork.types import Market, Votes

AHEAD = 21  # fixings, about one month
TOP = 3
FIRST_YEAR = 2005


def answers(market: Market, ahead: int = AHEAD) -> np.ndarray:
    """Price change and interest over the next `ahead` fixings, less the average of the nine.

    Row t is known only at row t + ahead.
    """
    days = np.diff([day.toordinal() for day in market.dates])
    gap = np.nan_to_num(market.rate - market.usd_rate[:, None])  # unknown on the first two days
    earned = gap[:-1] * days[:, None] / 36_500
    steps = np.diff(np.log(market.price), axis=0) + earned
    total = np.vstack((np.zeros(steps.shape[1]), np.cumsum(steps, axis=0)))
    result = np.full(market.price.shape, np.nan)
    result[:-ahead] = total[ahead:] - total[:-ahead]
    return result - result.mean(axis=1, keepdims=True)


def fit(inputs: np.ndarray, answer: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Ridge on standardised columns. The penalty is one for each training row.

    That halves the weight of an input that stands alone. It was fixed before any result.
    """
    known = np.isfinite(inputs)
    count = np.maximum(known.sum(axis=0), 1)
    mean = np.where(known, inputs, 0).sum(axis=0) / count
    spread = np.sqrt((np.where(known, inputs - mean, 0) ** 2).sum(axis=0) / count)
    spread = np.where(spread > 1e-12, spread, 1)
    x = standardise(inputs, mean, spread)
    weights = np.linalg.solve(x.T @ x + len(x) * np.eye(x.shape[1]), x.T @ (answer - answer.mean()))
    return weights, mean, spread


def standardise(inputs: np.ndarray, mean: np.ndarray, spread: np.ndarray) -> np.ndarray:
    """A reading that is not known counts as an average one."""
    return np.nan_to_num((inputs - mean) / spread)


def forecasts(market: Market, inputs: np.ndarray) -> np.ndarray:
    """Forecast each fixing with the model of its own January."""
    years = np.array([day.year for day in market.dates])
    answer = answers(market)
    result = np.full(market.price.shape, np.nan)
    for year in range(FIRST_YEAR, int(years[-1]) + 1):
        now = np.flatnonzero(years == year)
        fitted_on = now[0]
        # The answer of the last training row is complete before the fitting day.
        rows = np.arange(fitted_on - AHEAD)
        use = np.isfinite(answer[rows])
        weights, mean, spread = fit(inputs[rows][use], answer[rows][use])
        result[now] = standardise(inputs[now], mean, spread) @ weights
    return result


def ranked(market: Market, score: np.ndarray) -> np.ndarray:
    return held(best_against_worst(score, TOP), looks(market.dates, MONTH))


def rank_link(market: Market, score: np.ndarray, first: int, last: int) -> float:
    """The average link between a forecast order and what came next, one look a month."""
    answer = answers(market)
    rows = np.flatnonzero(looks(market.dates, MONTH))
    links = []
    for t in rows[(rows >= first) & (rows < last)]:
        known = np.isfinite(score[t]) & np.isfinite(answer[t])
        if known.sum() > 2 and np.ptp(score[t][known]) > 0:
            links.append(link(score[t][known], answer[t][known]))
    return float(np.mean(links))


def learned_rules(market: Market, votes: Votes) -> tuple[list[Rule], dict[str, np.ndarray]]:
    """The two rules, and the forecasts behind them."""
    by_name = {
        "Learned from our five votes": votes.vote.astype(float),
        "Learned from our five readings": votes.reading,
    }
    scores = {name: forecasts(market, inputs) for name, inputs in by_name.items()}
    rules = [Rule("learned", name, ranked(market, score)) for name, score in scores.items()]
    return rules, scores
