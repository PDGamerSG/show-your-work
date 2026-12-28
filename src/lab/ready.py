"""Is it ready for real money? A checklist, and how a next year should look.

The checks were written after both periods were known, so they judge nothing new. The reading of
a next year was written before any next year existed. Nothing here is advice.
"""

from __future__ import annotations

import json
from collections import Counter
from collections.abc import Sequence
from datetime import date
from statistics import NormalDist

import numpy as np

from lab import PERIODS
from lab.signals import open_bench
from showwork.export import WEB_DATA
from showwork.metrics import FIXINGS_A_YEAR, largest_drawdown, yearly_table
from showwork.types import CURRENCIES, FACTORS, Result

WRITTEN = "2026-12-28"  # the day the readings below were fixed
MET, NOT_MET, NOT_STARTED = "met", "not met", "not started"
WEEK_LATE = 5  # fixings. Orders up to a week late must still leave a profit
FORWARD_MONTHS = 12
GOOD_SHARPE = 0.5  # a good system, chosen in advance and not worked out from our result
SURE, CHANCE = 0.95, 0.80  # how sure we want to be, and how often a good system should pass

# From the lowest years to the highest. `zone` picks one.
ZONES = [
    {
        "id": "below",
        "name": "Worse than every tested year",
        "means": "Stop, and look for a fault in the data, the orders or the rules. It can also be "
        "chance: one year this low does not prove that the backtest misled us.",
    },
    {
        "id": "low",
        "name": "In the lowest quarter",
        "means": "A poor year, but the tests had years like it. Check that every order "
        "matches the record. It does not show that the system is broken.",
    },
    {
        "id": "middle",
        "name": "In the middle half",
        "means": "An ordinary year. Years like this made money and lost money in the tests.",
    },
    {
        "id": "high",
        "name": "In the highest quarter",
        "means": "A good year, but the tests had years like it. It is no reason to trade larger.",
    },
    {
        "id": "above",
        "name": "Better than every tested year",
        "means": "Look for a fault in the prices, the costs and the records before you trust it.",
    },
]


def published(period: str, name: str) -> dict | list:
    return json.loads((WEB_DATA / period / f"{name}.json").read_text(encoding="utf-8"))


def pct(share: float, digits: int = 1) -> str:
    """0.034 -> "+3.4%", with a real minus sign, as the page writes it."""
    return f"{share:+.{digits}%}".replace("-", "\N{MINUS SIGN}")


def dollars(amount: float) -> str:
    return f"{'lost' if amount < 0 else 'made'} ${abs(amount):,.0f}"


def state(passed: bool) -> str:
    return MET if passed else NOT_MET


def row(name: str, group: str, check: str, see: str, link: str | None, now: tuple) -> dict:
    """One line of the checklist. `link` is a section of the page."""
    return {
        "id": name,
        "group": group,
        "check": check,
        "see": see,
        "link": link,
        "state": now[0],
        "now": now[1],
    }


def range_above_zero(ranges: dict[str, tuple[float, float]]) -> tuple[str, str]:
    (low, high), (old_low, old_high) = ranges["final"], ranges["development"]
    return (
        state(low > 0 and old_low > 0),
        f"The range is {pct(low)} to {pct(high)} in the final test, and "
        f"{pct(old_low)} to {pct(old_high)} in practice.",
    )


def without_best_trades(trades: dict) -> tuple[str, str]:
    few = trades["left_out"]
    return (
        state(trades["without_best"] > 0),
        f"Without its {few} best of {trades['count']} trades, the final test "
        f"{dollars(trades['without_best'])}. This is a hard check: without the {few} worst "
        f"as well, it {dollars(trades['without_both'])}.",
    )


def beats_luck(factors: dict[str, list[dict]]) -> tuple[str, str]:
    better = {
        period: [f["name"] for f in rows if f["verdict"] == "Better than luck"]
        for period, rows in factors.items()
    }
    names = f" ({', '.join(better['final'])})" if better["final"] else ""
    return (
        state(all(len(names) == len(FACTORS) for names in better.values())),
        f"{len(better['final'])} of {len(FACTORS)} factors did in the final test{names}, "
        f"and {len(better['development'])} of {len(FACTORS)} in practice.",
    )


def twice_the_costs(summaries: dict[str, dict]) -> tuple[str, str]:
    double = {
        period: next(c["total_return"] for c in s["cost_check"] if c["multiple"] == 2)
        for period, s in summaries.items()
    }
    return (
        state(double["final"] > 0),
        f"At twice the costs the final test returned {pct(double['final'])}. The practice years "
        f"lost money at our own costs, and returned {pct(double['development'])} at twice.",
    )


def filled_late(steps: list[dict]) -> tuple[str, str]:
    single = {s["first"]: s["total"] for s in steps if s["first"] == s["last"] and s["first"]}
    week = [total for days, total in single.items() if days <= WEEK_LATE]
    loss = next((days for days, total in single.items() if total < 0), None)
    later = "" if loss is None else f" At {loss} days late it returned {pct(single[loss])}."
    return (
        state(min(week) > 0),
        f"With orders 1 to {WEEK_LATE} trading days late, the final test returned between "
        f"{pct(min(week))} and {pct(max(week))}.{later} Stops still acted on time.",
    )


def limits_held(summaries: dict[str, dict], limits: list[dict]) -> tuple[str, str]:
    dollar = next(r for r in limits if r["name"] == "Net dollars")
    passed = all(claim["passed"] for s in summaries.values() for claim in s["claims"][2:3])
    return (
        state(passed),
        "No order broke a limit in either period. Limits apply to new orders only: after a "
        f"position closed, the bet on the dollar reached {dollar['peak']:.1%} of the balance, "
        f"past its {dollar['limit']:.0%} limit.",
    )


def checklist(largest_fall: float) -> list[dict]:
    summary = {p: published(p, "summary") for p in PERIODS}
    ranges = {
        p: (s["mean_daily_low"] * FIXINGS_A_YEAR, s["mean_daily_high"] * FIXINGS_A_YEAR)
        for p, s in summary.items()
    }
    all_jump = published("final", "dollar")["all_jump_loss"]
    return [
        row(
            "range",
            "evidence",
            "The likely range of the yearly average is above zero, in both periods",
            "Results",
            "results",
            range_above_zero(ranges),
        ),
        row(
            "best-trades",
            "evidence",
            "The profit survives without its few best trades",
            "Leaving one out",
            "leaving-out",
            without_best_trades(published("final", "leaving_out")["trades"]),
        ),
        row(
            "luck",
            "evidence",
            "Every factor beats luck, with all five tries counted, in both periods",
            "The lineup",
            "lineup",
            beats_luck({p: published(p, "factors") for p in PERIODS}),
        ),
        row(
            "costs",
            "evidence",
            "The final profit survives twice the costs",
            "Results",
            "results",
            twice_the_costs(summary),
        ),
        row(
            "late",
            "evidence",
            "The final profit survives orders filled up to a week late",
            "Results",
            "results",
            filled_late(published("final", "late")["steps"]),
        ),
        row(
            "prices",
            "evidence",
            "The prices are ones we could really trade at",
            "The data notes",
            None,
            (
                NOT_MET,
                f"We use 1 reference rate a day for each of {len(CURRENCIES)} currencies. "
                "The central bank that publishes them advises against trading on them.",
            ),
        ),
        row(
            "forward",
            "evidence",
            f"A record of {FORWARD_MONTHS} new months that nobody had seen",
            "A dated record, added to each day",
            None,
            (
                NOT_STARTED,
                f"0 of {FORWARD_MONTHS} months. This hackathon allows only past or made-up data.",
            ),
        ),
        row(
            "limits",
            "machinery",
            "No order breaks a risk limit",
            "Crashes and limits",
            "risk",
            limits_held(summary, published("final", "limits")["rows"]),
        ),
        row(
            "account",
            "machinery",
            "A practice account matches our record every day",
            "The account beside the record",
            None,
            (NOT_STARTED, "0 days compared. We have no practice account."),
        ),
        row(
            "switch",
            "machinery",
            "The stop switch works on a practice account",
            "The order desk",
            "desk",
            (
                NOT_STARTED,
                "0 tests on a practice account. The order desk in the Lab uses only "
                "made-up orders.",
            ),
        ),
        row(
            "loss",
            "owner",
            "The owner has written down the largest loss they accept",
            "The owner's own note",
            None,
            (
                NOT_STARTED,
                f"No amount is written. The largest tested fall was {-largest_fall:.1%}. If every "
                f"open position had jumped against us at once, it could have been {all_jump:.1%}.",
            ),
        ),
        row(
            "adviser",
            "owner",
            "A qualified adviser has looked at it",
            "The adviser's answer",
            None,
            (NOT_STARTED, "No adviser has looked at it."),
        ),
    ]


def spread(returns: Sequence[float]) -> dict:
    """Lowest, lower quarter, middle, upper quarter and highest, and how many lost money."""
    values = np.asarray(returns, dtype=float)
    names = ("lowest", "lower", "middle", "upper", "highest")
    marks = np.percentile(values, [0, 25, 50, 75, 100])
    return {
        **{name: round(float(mark), 5) for name, mark in zip(names, marks, strict=True)},
        "lost": int((values < 0).sum()),
        "count": len(values),
    }


def zone(year_return: float, band: dict) -> str:
    """Which reading a next year gets. A return exactly on a line belongs to the calmer side."""
    if year_return < band["lowest"]:
        return "below"
    if year_return < band["lower"]:
        return "low"
    if year_return <= band["upper"]:
        return "middle"
    if year_return <= band["highest"]:
        return "high"
    return "above"


def rolling(equity: np.ndarray, length: int = FIXINGS_A_YEAR) -> np.ndarray:
    """The return of every stretch of `length` fixings inside one period."""
    return equity[length:] / equity[:-length] - 1.0


def no_skill_inside(daily: np.ndarray, band: dict, rules: dict) -> float:
    """How often a year with the same daily swings, but no average gain, lands inside the band."""
    settings = rules["evidence"]
    draws, block = settings["bootstrap_draws"], settings["bootstrap_block"]
    rng = np.random.default_rng(settings["seed"])
    level = daily - daily.mean()
    place = rng.integers(len(level), size=draws)
    grown = 1.0 + level[place]
    for _ in range(1, FIXINGS_A_YEAR):
        place = (place + 1) % len(level)
        jump = rng.random(draws) < 1 / block
        place[jump] = rng.integers(len(level), size=jump.sum())
        grown *= 1.0 + level[place]
    years = grown - 1.0
    return float(np.mean((years >= band["lowest"]) & (years <= band["highest"])))


def years_needed(sharpe: float, sure: float = SURE, chance: float = CHANCE) -> float:
    """Years of record before a system this good passes a two-sided test this often."""
    normal = NormalDist()
    return ((normal.inv_cdf((1 + sure) / 2) + normal.inv_cdf(chance)) / sharpe) ** 2


def chance_to_tell(sharpe: float, years: float, sure: float = SURE) -> float:
    """How often a system this good would look better than luck after so many years."""
    normal = NormalDist()
    return 1 - normal.cdf(normal.inv_cdf((1 + sure) / 2) - sharpe * years**0.5)


def tested_years(results: dict[str, Result]) -> list[dict]:
    """Every calendar year of both periods, with the number of daily prices in it."""
    years = []
    for period, result in results.items():
        days = Counter(day.year for day in result.dates)
        years += [
            {
                "year": line["year"],
                "period": period,
                "return": round(line["return"], 5),
                "fixings": days[line["year"]],
            }
            for line in yearly_table(result.dates, result)
        ]
    return years


def limit_days(results: dict[str, Result], limit: float) -> list[date]:
    """The days on which the account lost at least the daily limit."""
    return [
        day
        for result in results.values()
        for day, change in zip(result.dates, result.returns, strict=True)
        if change <= -limit
    ]


def stops(band: dict, largest_fall: float, bad_days: list[date], rules: dict) -> list[str]:
    """What would end a run on a practice account. Fixed now, so nobody can argue later."""
    months = Counter((day.year, day.month) for day in bad_days)
    twice = sum(times > 1 for times in months.values())
    often = f"twice in the same month {twice} times" if twice else "never twice in one month"
    return [
        f"A calendar year ends below {pct(band['lowest'])}, the lowest tested year.",
        f"The balance falls more than {-largest_fall:.1%} from its highest point, "
        "the largest fall in the tests.",
        f"The account loses {rules['limits']['daily_loss']:.1%} in one day twice in the same "
        f"month. In the tests that loss came on {len(bad_days)} days, {often}.",
        "The account and our record differ, and nobody finds the reason that day.",
        "An order is refused or a position closes, and no reason is written down.",
    ]


def page(rules: dict) -> dict:
    """What lab/ready.json holds."""
    bench = open_bench(rules)
    votes = rules["decision"]["enter_votes"]
    results = {p: bench.trade(bench.net, p, enter_votes=votes) for p in PERIODS}
    years = tested_years(results)
    band = spread([y["return"] for y in years])
    short, full = years[-1], [y["fixings"] for y in years[:-1]]
    fall = min(largest_drawdown(r.dates, r.equity)[0] for r in results.values())
    rows = checklist(fall)
    daily = np.concatenate([r.returns[1:] for r in results.values()])  # nothing is held on day one
    return {
        "written": WRITTEN,
        "met": sum(r["state"] == MET for r in rows),
        "rows": rows,
        "years": years,
        "short_year": {
            "year": short["year"],
            "until": results["final"].dates[-1].isoformat(),
            "fixings": short["fixings"],
            "usual": [min(full), max(full)],
            "highest_without": max(y["return"] for y in years[:-1]),
        },
        "band": band,
        "rolling": {
            "length": FIXINGS_A_YEAR,
            **spread(np.concatenate([rolling(r.equity) for r in results.values()])),
        },
        "zones": ZONES,
        "no_skill": {
            "inside": round(no_skill_inside(daily, band, rules), 3),
            "tries": rules["evidence"]["bootstrap_draws"],
        },
        "record": {
            "sharpe": GOOD_SHARPE,
            "chance": CHANCE,
            "years": round(years_needed(GOOD_SHARPE), 1),
            "after_one_year": round(chance_to_tell(GOOD_SHARPE, 1), 3),
        },
        "stops": stops(band, fall, limit_days(results, rules["limits"]["daily_loss"]), rules),
    }
