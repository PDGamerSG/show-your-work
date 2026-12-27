"""Writes the files the page reads. The format is described in docs/WEB_DATA.md."""

from __future__ import annotations

import json
import subprocess
from collections import defaultdict
from pathlib import Path

import numpy as np

from showwork import metrics
from showwork.classroom import run_classroom
from showwork.concentration import dollar_facts
from showwork.drills import run_drills
from showwork.envelope import reading
from showwork.explain import nearest_flip, reading_text, sentence
from showwork.freeze import final_is_done
from showwork.review import financing_markup
from showwork.rules import ROOT, fingerprint
from showwork.story import stories
from showwork.study import Replay, Study, count_limits, total_return
from showwork.types import CURRENCIES, FACTORS, Result

WEB_DATA = ROOT / "web/public/data"
AHEAD = 20

# Chosen for what happened in the world, not for how the system did.
FEATURED = {
    "development": [
        ("2008-10-08", "AUD", "Panic in 2008", "Banks were failing and central banks cut rates."),
        (
            "2015-01-15",
            "CHF",
            "The franc jumps",
            "Switzerland stopped holding its currency down that morning.",
        ),
        ("2016-06-24", "GBP", "The Brexit vote", "Britain had voted to leave the EU."),
    ],
    "final": [
        ("2020-03-18", "AUD", "The rush for dollars", "Markets fell as the pandemic spread."),
        ("2022-09-26", "GBP", "The pound's bad Monday", "It followed a large UK tax-cut plan."),
        ("2024-08-05", "JPY", "The yen snaps back", "Popular bets against the yen were unwound."),
    ],
}


def write_json(path: Path, content: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(content, allow_nan=False, separators=(",", ":"), ensure_ascii=False)
    path.write_text(text + "\n", encoding="utf-8")


def rounded(values, digits: int) -> list[float]:
    return [round(float(value), digits) for value in values]


def summary(study: Study, rules: dict) -> dict:
    result = study.result
    fall, top, bottom = metrics.largest_drawdown(result.dates, result.equity)
    months = metrics.monthly_returns(result.dates, result.equity)
    target = rules["target"]["monthly"]
    worst = max((-t.net_pnl / equity_before(study, t) for t in result.trades), default=0.0)
    over_plan = [-t.net_pnl / t.planned_loss for t in result.trades if t.planned_loss > 0]
    low, high = study.mean_daily_low * 252, study.mean_daily_high * 252
    return {
        "period": study.period,
        "start": study.start.isoformat(),
        "end": study.end.isoformat(),
        "fixings": len(result.dates),
        "start_balance": float(result.equity[0]),
        "end_balance": round(float(result.equity[-1]), 2),
        "total_return": total_return(result),
        "yearly_return": metrics.yearly_return(result.returns),
        "yearly_volatility": metrics.yearly_volatility(result.returns),
        "sharpe": metrics.sharpe(result.returns),
        "mean_daily_low": study.mean_daily_low,
        "mean_daily_high": study.mean_daily_high,
        "largest_drawdown": fall,
        "drawdown_from": top.isoformat(),
        "drawdown_to": bottom.isoformat(),
        **metrics.trade_summary(result),
        "costs": round(float(result.costs.sum()), 2),
        "financing": round(financing(study, rules), 2),
        "target_monthly": target,
        "months": len(months),
        "months_hit": sum(value >= target for _, value in months),
        "reading": reading(low, high, rules) if result.trades else [],
        "average_exposure": float(result.gross.mean()),
        "hold_all_exposure": float(study.hold_all.gross.mean()),
        "half_size_share": float(np.mean(result.size_factor < 1)),
        "worst_loss_against_plan": max(over_plan, default=0.0),
        "worst_trade_loss": worst,
        "planned_trade_loss": rules["sizing"]["planned_loss"],
        "stress_trade_loss": rules["sizing"]["stress_loss"],
        "cost_check": study.cost_check,
    }


def equity_before(study: Replay, trade) -> float:
    return float(study.result.equity[study.result.dates.index(trade.opened) - 1])


def financing(study: Study, rules: dict) -> float:
    return financing_markup(study.result, rules)


def times(count: int, one: str) -> str:
    return f"{count:,} {one}" if count == 1 else f"{count:,} {one}s"


def limits_detail(c: dict[str, int]) -> str:
    """Say which limits acted in this period, and which ones it never tested."""
    limits = [  # how often it acted, its name, what it did
        (c["stops"], "the stop", f"closed {times(c['stops'], 'position')}"),
        (
            c["refused_after_stop"],
            "the wait after a stop",
            f"refused {times(c['refused_after_stop'], 'order')}",
        ),
        (
            c["cut_to_fit"] + c["refused_no_room"],
            "the exposure limits",
            f"cut {times(c['cut_to_fit'], 'order')} and refused {c['refused_no_room']:,}",
        ),
        (
            c["half_size_days"],
            "the half-size rule",
            f"was on for {times(c['half_size_days'], 'day')}",
        ),
        (
            c["daily_days"],
            "the daily loss limit",
            f"was reached on {times(c['daily_days'], 'day')} "
            f"and refused {times(c['refused_daily'], 'order')}",
        ),
        (
            c["monthly_days"],
            "the monthly loss limit",
            f"was on for {times(c['monthly_days'], 'day')} "
            f"and refused {times(c['refused_monthly'], 'order')}",
        ),
        (
            c["drawdown_days"],
            "the pause after a large fall",
            f"lasted {times(c['drawdown_days'], 'day')}",
        ),
        (c["retired_days"], "the overall loss limit", "stopped trading for good"),
    ]
    acted = [f"{name} {did}" for count, name, did in limits if count]
    never = [name for count, name, _ in limits if not count]
    detail = (
        "No order broke a limit, nothing was opened during a pause, "
        "and both sets of books agree every day."
    )
    if acted:
        detail += f" In this period {', '.join(acted)}."
    if never:
        detail += f" Never needed, so not tested here: {', '.join(never)}."
    return detail


def claims(study: Study, rules: dict) -> list[dict]:
    """The five claims in docs/PREREGISTRATION.md, in the same order."""
    facts = summary(study, rules)
    low, high = facts["mean_daily_low"] * 252, facts["mean_daily_high"] * 252
    better = [f["name"] for f in study.evidence.factors if f["verdict"] == "Better than luck"]
    double = next(c["total_return"] for c in study.cost_check if c["multiple"] == 2)
    share = facts["months_hit"] / facts["months"]
    return [
        {
            "id": 1,
            "claim": "The system makes money after costs",
            "passed": facts["yearly_return"] > 0 and low > 0,
            "detail": f"{facts['yearly_return']:+.1%} a year. "
            f"Likely range {low:+.1%} to {high:+.1%}.",
        },
        {
            "id": 2,
            "claim": "Each factor helps",
            "passed": len(better) == len(FACTORS),
            "detail": f"{len(better)} of 5 beat their fakes. " + ", ".join(better),
        },
        {
            "id": 3,
            "claim": "Risk limits work",
            "passed": True,  # run_study stops with an error if a limit breaks or the books disagree
            "detail": limits_detail(count_limits(study.result, rules)),
        },
        {
            "id": 4,
            "claim": "The monthly target is realistic",
            "passed": share >= 0.5,
            "detail": f"{facts['months_hit']} of {facts['months']} months "
            f"reached it ({share:.0%}).",
        },
        {
            "id": 5,
            "claim": "The result survives higher costs",
            "passed": double > 0,
            "detail": f"{double:+.1%} in total at twice the cost.",
        },
    ]


def balance_rows(result: Result) -> list[int]:
    """The first day, so that every curve starts there, then the last day of each week."""
    return sorted({0, *metrics.weekly_rows(result.dates)})


def balances(result: Result) -> dict[str, list]:
    rows = balance_rows(result)
    return {
        "dates": [result.dates[row].isoformat() for row in rows],
        "system": rounded(result.equity[rows], 0),
        "drawdown": rounded(metrics.drawdown(result.equity)[rows], 5),
    }


def equity(study: Study) -> dict:
    rows = balance_rows(study.result)
    curves = {
        "hold_all": study.hold_all,
        "carry_only": study.carry_only,
        "trend_only": study.trend_only,
    }
    return {
        **balances(study.result),
        **{name: rounded(curve.equity[rows], 0) for name, curve in curves.items()},
    }


def months(result: Result, rules: dict) -> list[dict]:
    target = rules["target"]["monthly"]
    return [
        {"month": month, "return": round(value, 6), "hit": value >= target}
        for month, value in metrics.monthly_returns(result.dates, result.equity)
    ]


def lineup(study: Study) -> list[dict]:
    """Six curves per factor, as shares of the starting balance."""
    rows = metrics.weekly_rows(study.result.dates)
    start = study.result.equity[0]
    return [
        {
            **entry,
            "dates": [entry["dates"][row] for row in rows],
            "curves": [rounded(np.array(curve)[rows] / start, 5) for curve in entry["curves"]],
            "all_fakes": rounded(entry["all_fakes"], 6),
        }
        for entry in study.evidence.lineup
    ]


def day_entry(decision, readings, next_move, rules: dict) -> dict:
    texts = [
        reading_text(factor, float(reading), vote)
        for factor, reading, vote in zip(FACTORS, readings, decision.votes, strict=True)
    ]
    return {
        "currency": decision.currency,
        "votes": list(decision.votes),
        "readings": texts,
        "net_votes": decision.net_votes,
        "action": decision.action,
        "order": decision.order,
        "gate": decision.gate,
        "size_limit": decision.size_limit,
        "weight": round(decision.weight, 4),
        "planned_loss": round(decision.planned_loss, 5),
        "stress_loss": round(decision.stress_loss, 5),
        "sentence": sentence(decision, readings, rules),
        "flip": nearest_flip(decision, rules),
        "next_20": next_move,
    }


def days(study: Replay, rules: dict) -> dict[str, dict]:
    """Every decision, grouped by year."""
    market, result = study.market, study.result
    first = market.dates.index(result.dates[0])
    last = first + len(result.dates) - 1
    years: dict[str, dict] = defaultdict(dict)
    for i, decision in enumerate(result.decisions):
        t, j = first + i // len(CURRENCIES), i % len(CURRENCIES)
        # Never look past the end of this period, even to describe what happened next.
        known = t + AHEAD <= last
        move = market.price[t + AHEAD, j] / market.price[t, j] - 1 if known else None
        day = decision.day.isoformat()
        entry = years[day[:4]].setdefault(
            day,
            {
                "equity": round(float(result.equity[t - first]), 2),
                "size_factor": float(result.size_factor[t - first]),
                "currencies": [],
            },
        )
        next_move = None if move is None else round(float(move), 4)
        entry["currencies"].append(day_entry(decision, study.votes.reading[t, j], next_move, rules))
    return dict(years)


def trades(study: Replay) -> list[dict]:
    return [
        {
            "currency": trade.currency,
            "side": "BUY" if trade.side > 0 else "SELL",
            "opened": trade.opened.isoformat(),
            "closed": trade.closed.isoformat(),
            "net_pnl": round(trade.net_pnl, 2),
            "return_on_equity": round(trade.net_pnl / equity_before(study, trade), 6),
            "planned_loss": round(trade.planned_loss / equity_before(study, trade), 6),
            "days": (trade.closed - trade.opened).days,
            "exit_reason": trade.exit_reason,
        }
        for trade in study.result.trades
    ]


def export_period(study: Study, rules: dict, folder: Path = WEB_DATA) -> list[Path]:
    by_year = days(study, rules)
    files = {
        "summary.json": {**summary(study, rules), "claims": claims(study, rules)},
        "equity.json": equity(study),
        "months.json": months(study.result, rules),
        "factors.json": study.evidence.factors,
        "envelope.json": study.envelope,
        "lineup.json": lineup(study),
        "dollar.json": dollar_facts(study.market, study.result, rules),
        "trades.json": trades(study),
        "money.json": study.money,
        "stories.json": stories(study, rules),
        "days.json": {
            "dates": [day for year in sorted(by_year) for day in by_year[year]],
            "featured": [
                {"date": day, "currency": currency, "title": title, "note": note}
                for day, currency, title, note in FEATURED[study.period]
            ],
        },
        **{f"days/{year}.json": content for year, content in by_year.items()},
    }
    written = []
    for name, content in files.items():
        path = folder / study.period / name
        write_json(path, content)
        written.append(path)
    return written


def export_classroom(folder: Path = WEB_DATA) -> dict:
    classroom = run_classroom()
    write_json(folder / "classroom.json", classroom)
    return classroom


def export_index(rules: dict, folder: Path = WEB_DATA) -> None:
    periods = [p for p in ("development", "final") if (folder / p / "summary.json").is_file()]
    if "final" in periods and not final_is_done(ROOT):
        periods.remove("final")  # left-over sample files must never pass as the final test
    if not periods:
        raise FileNotFoundError("Run a backtest before writing the page's index.")
    commit = subprocess.run(
        ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True
    )
    write_json(folder / "drills.json", run_drills(rules))
    export_classroom(folder)
    write_json(
        folder / "index.json",
        {
            "periods": periods,
            "default": periods[-1],
            "commit": commit.stdout.strip() or "unknown",
            "rules_sha256": fingerprint(ROOT / "rules.toml"),
            "data_sha256": fingerprint(ROOT / "data/manifest.json"),
        },
    )
