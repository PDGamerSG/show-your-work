"""Runs one period from start to finish and collects everything the report and page need."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import date

import numpy as np

from showwork.audit import check_books
from showwork.data import load_market
from showwork.engine import prepare, run
from showwork.envelope import fans, misreadings
from showwork.evidence import Evidence, block_bootstrap
from showwork.evidence import study as test_factors
from showwork.factors import cast_votes
from showwork.review import review_money
from showwork.rules import with_changes
from showwork.types import FACTORS, Gate, Market, Result, Votes

COST_MULTIPLES = (0, 1, 2, 3)
RECEIPT = ROOT / "final_receipt.json"


@dataclass(frozen=True)
class Replay:
    """One period traded from the raw files, without the factor tests."""

    period: str
    start: date
    end: date
    market: Market
    votes: Votes
    result: Result


@dataclass(frozen=True)
class Study(Replay):
    """The same period with everything it is compared with."""

    hold_all: Result
    carry_only: Result
    trend_only: Result
    cost_check: list[dict]
    mean_daily_low: float
    mean_daily_high: float
    evidence: Evidence
    envelope: dict
    money: dict  # what money.json holds, from review.py


def period_dates(rules: dict, period: str) -> tuple[date, date]:
    return rules["periods"][f"{period}_start"], rules["periods"][f"{period}_end"]


def expected_days(rules: dict) -> int:
    """Roughly how many fixings the final test has. Counted from the calendar, not the data."""
    start, end = period_dates(rules, "final")
    return round((end - start).days / 365.25 * 256)


def make_envelope(rules: dict, result: Result, period: str, replay_development) -> dict:
    """Everything here comes from development returns, so it was fixed before the final test."""
    if period == "development":
        return {
            "fans": fans(result.returns, expected_days(rules), rules),
            "misreadings": misreadings(result.returns, expected_days(rules), rules),
            "system": None,
        }
    past = replay_development().returns
    days = len(result.dates)
    drawn = fans(past, days, rules)
    weeks = [round(year * 252) - 1 for year in drawn["years"]]
    path = np.cumsum(result.returns)[weeks]
    return {
        "fans": drawn,
        "misreadings": misreadings(past, expected_days(rules), rules),
        "system": path.round(5).tolist(),
    }


def total_return(result: Result) -> float:
    return float(result.equity[-1] / result.equity[0] - 1.0)


def always_buy(votes: Votes) -> Votes:
    """No skill at all: every currency gets a buy vote every day."""
    vote = np.zeros_like(votes.vote)
    vote[:, :, FACTORS.index("trend")] = 1
    return Votes(vote, vote.astype(float))


def replay_period(rules: dict, period: str) -> Replay:
    """Trade a period again. The final one stays closed until the final test has run."""
    if period == "final":
        if not RECEIPT.is_file():
            raise PermissionError("Days after 2016 stay closed until the final test has run.")
        check_freeze(ROOT)
    start, end = period_dates(rules, period)
    market = load_market(rules, final=period == "final")
    votes = cast_votes(market, rules)
    result = run(market, votes, rules, start, end, keep_decisions=True)
    check_books(market, result, rules)
    check_limits(result, rules)
    return Replay(period, start, end, market, votes, result)


def run_study(rules: dict, period: str, *, workers: int | None = None) -> Study:
    start, end = period_dates(rules, period)
    market = load_market(rules, final=period == "final")
    votes = cast_votes(market, rules)
    prepared = prepare(market, rules)

    def replay(some_votes, some_rules=rules, **options):
        result = run(market, some_votes, some_rules, start, end, prepared=prepared, **options)
        check_books(market, result, rules)
        return result

    result = replay(votes, keep_decisions=True)
    check_limits(result, rules)

    def replay_development():
        first, last = period_dates(rules, "development")
        return run(market, votes, rules, first, last, prepared=prepared)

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
        make_envelope(rules, result, period, replay_development),
        review_money(market, votes, result, rules, start, end, workers=workers),
    )


class LimitBroken(ValueError):
    """An order was placed that the rules forbid."""


def same_month(a: date, b: date) -> bool:
    return (a.year, a.month) == (b.year, b.month)


def find_pauses(result: Result, rules: dict) -> dict[str, set[date]]:
    """Find every paused day again, using only the dates and the balances.

    The last day is left out, because no order is written on it.
    """
    limits, dates = rules["limits"], result.dates
    balances = result.equity.tolist()
    pauses = {"daily": set(), "monthly": set(), "drawdown": set(), "retired": set()}
    all_time_high = peak = yesterday = month_start = balances[0]
    month_is_paused = False
    resume = None  # the row where a drawdown pause ends
    for i, day in enumerate(dates[:-1]):
        balance = balances[i]
        if i == 0 or not same_month(day, dates[i - 1]):
            month_start, month_is_paused = yesterday, False
        if balance <= month_start * (1 - limits["monthly_loss"]):
            month_is_paused = True
        # Orders written on the last day of a month are filled in the next one.
        if month_is_paused and same_month(day, dates[i + 1]):
            pauses["monthly"].add(day)
        if balance <= yesterday * (1 - limits["daily_loss"]):
            pauses["daily"].add(day)

        all_time_high = max(all_time_high, balance)
        if pauses["retired"] or balance <= all_time_high * (1 - limits["retire_drawdown"]):
            pauses["retired"].add(day)
        elif resume is not None and i < resume:
            pauses["drawdown"].add(day)
        else:
            peak = balance if i == resume else max(peak, balance)
            resume = None
            if balance <= peak * (1 - limits["flat_drawdown"]):
                pauses["drawdown"].add(day)
                resume = i + limits["flat_days"]
        yesterday = balance
    return pauses


def count_limits(result: Result, rules: dict) -> dict[str, int]:
    """How often each limit acted. Zero means this period never tested it."""
    pauses = find_pauses(result, rules)
    gates = Counter(decision.gate for decision in result.decisions)
    return {
        "stops": gates[Gate.STOP_LOSS],
        "refused_after_stop": gates[Gate.COOLING_OFF],
        "cut_to_fit": gates[Gate.CUT_TO_FIT],
        "refused_no_room": gates[Gate.NO_ROOM],
        "half_size_days": int((result.size_factor[:-1] == 0.5).sum()),
        "daily_days": len(pauses["daily"]),
        "refused_daily": gates[Gate.DAILY_LOSS],
        "monthly_days": len(pauses["monthly"]),
        "refused_monthly": gates[Gate.MONTHLY_LOSS],
        "drawdown_days": len(pauses["drawdown"]),
        "retired_days": len(pauses["retired"]),
    }


def check_pauses(result: Result, rules: dict) -> None:
    """No position may be opened on a paused day, and every pause must last as long as the rule."""
    pauses = find_pauses(result, rules)
    for decision in result.decisions:
        for name, days in pauses.items():
            if decision.order == "open" and decision.day in days:
                raise LimitBroken(f"{decision.day} {decision.currency}: opened in a {name} pause")
    recorded = {
        day for day, size in zip(result.dates[:-1], result.size_factor, strict=False) if size == 0
    }
    wrong = recorded ^ (pauses["drawdown"] | pauses["retired"])
    if wrong:
        raise LimitBroken(f"{min(wrong)}: a drawdown pause starts or ends on the wrong day")


def check_limits(result: Result, rules: dict) -> None:
    """Look at every opening order and every pause again."""
    check_pauses(result, rules)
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
