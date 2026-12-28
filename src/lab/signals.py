"""Trade any idea with the published engine: same sizes, stop, costs, limits and second books."""

from __future__ import annotations

from dataclasses import dataclass
from functools import cached_property

import numpy as np

from lab import PERIODS
from showwork.audit import check_books
from showwork.data import load_market
from showwork.engine import Prepared, prepare, run
from showwork.factors import cast_votes
from showwork.metrics import largest_drawdown, trade_summary
from showwork.rules import with_changes
from showwork.study import period_dates, total_return
from showwork.types import CURRENCIES, FACTORS, Market, Result, Votes


def votes_from_net(net: np.ndarray) -> Votes:
    """Write a net vote per fixing and currency, from -5 to 5, the way the engine reads votes."""
    net = np.asarray(net)
    if net.ndim != 2 or net.shape[1] != len(CURRENCIES):
        raise ValueError("Expected one net vote per fixing and currency")
    if not np.array_equal(net, np.clip(np.rint(net), -len(FACTORS), len(FACTORS))):
        raise ValueError("A net vote is a whole number from -5 to 5")
    voting = np.arange(len(FACTORS)) < np.abs(net)[:, :, None]
    vote = (np.sign(net)[:, :, None] * voting).astype(np.int8)
    return Votes(vote, vote.astype(float))


@dataclass(frozen=True)
class Bench:
    """The market, ready to trade many ideas on. Row t of a signal may only use rows up to t."""

    rules: dict
    market: Market
    prepared: Prepared

    @cached_property
    def net(self) -> np.ndarray:
        """Our own system's net votes."""
        return cast_votes(self.market, self.rules).vote.sum(axis=2, dtype=int)

    def trade(self, net: np.ndarray, period: str, *, enter_votes: int = 1) -> Result:
        """Trade one period. A position opens at `enter_votes` and closes at 0 or against."""
        rules = with_changes(self.rules, **{"decision.enter_votes": enter_votes})
        start, end = period_dates(rules, period)
        votes = votes_from_net(net)
        result = run(self.market, votes, rules, start, end, prepared=self.prepared)
        check_books(self.market, result, rules)
        return result

    def rows(self, period: str) -> slice:
        """The rows of one period in the market's tables."""
        start, end = period_dates(self.rules, period)
        inside = [i for i, day in enumerate(self.market.dates) if start <= day <= end]
        return slice(inside[0], inside[-1] + 1)


def open_bench(rules: dict) -> Bench:
    market = load_market(rules, final=True)
    return Bench(rules, market, prepare(market, rules))


def facts(result: Result) -> dict:
    """The numbers every table in the lab shows."""
    trades = trade_summary(result)
    fall, _, _ = largest_drawdown(result.dates, result.equity)
    win_rate = trades["win_rate"]
    return {
        "total_return": round(total_return(result), 5),
        "largest_fall": round(fall, 5),
        "trades": trades["trades"],
        "win_rate": None if win_rate is None else round(win_rate, 4),
        "costs": round(float(result.costs.sum())),
    }


def both_periods(bench: Bench, net: np.ndarray, *, enter_votes: int = 1) -> dict[str, Result]:
    return {period: bench.trade(net, period, enter_votes=enter_votes) for period in PERIODS}
