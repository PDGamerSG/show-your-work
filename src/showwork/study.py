"""Runs one period from start to finish and collects everything the report and page need."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

import numpy as np

from showwork.audit import check_books
from showwork.data import load_market
from showwork.engine import prepare, run
from showwork.evidence import Evidence, block_bootstrap
from showwork.evidence import study as test_factors
from showwork.factors import cast_votes
from showwork.freeze import check as check_freeze
from showwork.rules import ROOT, with_changes
from showwork.types import FACTORS, Gate, Market, Result, Votes

COST_MULTIPLES = (0, 1, 2, 3)


@dataclass(frozen=True)
class Study:
    period: str
    start: date
    end: date
    market: Market
    votes: Votes
    result: Result
    hold_all: Result
    carry_only: Result
    trend_only: Result
    cost_check: list[dict]
    mean_daily_low: float
    mean_daily_high: float
    evidence: Evidence


def period_dates(rules: dict, period: str) -> tuple[date, date]:
    return rules["periods"][f"{period}_start"], rules["periods"][f"{period}_end"]


def total_return(result: Result) -> float:
    return float(result.equity[-1] / result.equity[0] - 1.0)


def always_buy(votes: Votes) -> Votes:
    """No skill at all: every currency gets a buy vote every day."""
    vote = np.zeros_like(votes.vote)
    vote[:, :, FACTORS.index("trend")] = 1
    return Votes(vote, vote.astype(float))


def run_study(rules: dict, period: str, *, workers: int | None = None) -> Study:
    start, end = period_dates(rules, period)
    if period == "final":
        check_freeze(ROOT)
    market = load_market(rules, final=period == "final")
    votes = cast_votes(market, rules)
    prepared = prepare(market, rules)

    def replay(some_votes, some_rules=rules, **options):
        result = run(market, some_votes, some_rules, start, end, prepared=prepared, **options)
        check_books(market, result, rules)
        return result

    result = replay(votes, keep_decisions=True)
    check_limits(result, rules)
    one_vote = with_changes(rules, **{"decision.enter_votes": 1})
    simple = {"account_limits": False}
    low, high, _ = block_bootstrap(result.returns, rules)
    return Study(
        period,
        start,
        end,
        market,
        votes,
        result,
        replay(always_buy(votes), one_vote, factors=("trend",), **simple),
        replay(votes, one_vote, factors=("carry",), **simple),
        replay(votes, one_vote, factors=("trend",), **simple),
        [
            {"multiple": k, "total_return": total_return(replay(votes, cost_multiple=float(k)))}
            for k in COST_MULTIPLES
        ],
        float(low[0]),
        float(high[0]),
        test_factors(market, votes, rules, start, end, workers=workers),
    )


class LimitBroken(ValueError):
    """An order was placed that the rules forbid."""


def check_limits(result: Result, rules: dict) -> None:
    """Look at every opening order again, using only the decision log."""
    sizing = rules["sizing"]
    for decision in result.decisions:
        if decision.order != "open":
            continue
        broken = (
            decision.planned_loss > sizing["planned_loss"] + 1e-12
            or decision.stress_loss > sizing["stress_loss"] + 1e-12
            or abs(decision.weight) > sizing["position_cap"] + 1e-12
            or decision.gate not in (Gate.OK, Gate.CUT_TO_FIT)
        )
        if broken:
            raise LimitBroken(f"{decision.day} {decision.currency}: {decision}")
    by_day: dict[date, list] = {}
    for decision in result.decisions:
        by_day.setdefault(decision.day, []).append(decision)
    for day, decisions in by_day.items():
        if not any(decision.order == "open" for decision in decisions):
            continue
        dollar = sum(d.weight for d in decisions)
        opened = sum(d.weight for d in decisions if d.order == "open")
        # Prices can carry old positions past a cap. A new order must not add to that.
        if abs(dollar) > rules["limits"]["net_dollar"] + 1e-9 and dollar * opened > 0:
            raise LimitBroken(f"{day}: net dollar exposure {dollar:.3f}")
        if sum(abs(d.weight) for d in decisions) > rules["limits"]["gross"] + 1e-9:
            raise LimitBroken(f"{day}: gross exposure is over the limit")
