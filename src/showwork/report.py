"""Writes the backtest report as a plain document."""

from __future__ import annotations

from pathlib import Path

from showwork import metrics
from showwork.concentration import dollar_facts
from showwork.export import claims, summary
from showwork.rules import ROOT
from showwork.study import Study, total_return

REPORTS = ROOT / "reports"


def percent(value: float | None, digits: int = 1) -> str:
    return "none" if value is None else f"{value:+.{digits}%}"


def share(value: float | None) -> str:
    return "none" if value is None else f"{value:.0%}"


def dollars(value: float | None) -> str:
    if value is None:
        return "none"
    whole = round(value)  # first, so a few cents never print as "-$0"
    return f"-${-whole:,}" if whole < 0 else f"${whole:,}"


def table(headings: list[str], rows: list[list[object]]) -> str:
    lines = [headings, ["---"] * len(headings), *rows]
    return "\n".join("| " + " | ".join(str(cell) for cell in line) + " |" for line in lines)


def best_year(factor: dict) -> str:
    part = factor["best_year_share"]
    return "no gain" if part is None else f"{part:.0%} ({factor['best_year']})"


def number(value: float | None) -> str:
    return "none" if value is None else f"{value:.2f}"


def reading_section(study: Study, facts: dict) -> str:
    """The final result in the words agreed beforehand, or what those words will be."""
    if study.period == "final":
        return "## Read the way we promised\n\n" + " ".join(facts["reading"])
    rows = [
        [row["world"], share(row["made_money"]), share(row["cannot_tell"]),
         share(row["target_ruled_out"])]
        for row in study.envelope["misreadings"]
    ]  # fmt: skip
    return (
        "## What the final test will be able to say\n\nIf the final years swing as much as these "
        "did, this is how often each sentence would appear.\n\n"
        + table(["If the system really has", "\"It made money\"", "\"We can't tell\"",
                 "\"The target is ruled out\""], rows)
    )  # fmt: skip


def headline(facts: dict) -> str:
    result = facts["total_return"]
    verb = "made" if result > 0 else "lost"
    return (
        f"The system {verb} {abs(result):.1%} in total, after costs, on top of cash interest "
        f"it would have earned anyway. Its largest fall was {-facts['largest_drawdown']:.1%}."
    )


def dollar_section(facts: dict, limits: dict) -> str:
    if facts["share"] is None:
        return "No position was held, so there was no bet to measure."
    as_high = facts["random_as_high"] or "None"
    counts = table(
        ["Open positions", "Days", "Usual share that is the dollar bet"],
        [[row["positions"], row["days"], share(row["share"])] for row in facts["by_count"]],
    )
    return "\n\n".join(
        [
            f"**{share(facts['share'])} of the daily swings in price profit were one bet: the "
            f"dollar** (likely range {share(facts['low'])} to {share(facts['high'])}). With buy "
            "or sell picked by a coin for each trade, at the same sizes and dates, the middle "
            f"result is {share(facts['random_share'])} (95% of tries fall between "
            f"{share(facts['random_low'])} and {share(facts['random_high'])}). "
            f"{as_high} of {facts['random_tries']} tries came out as high as ours. Swings are "
            "squared daily profits (variance).",
            "The bet is measured with a basket of all nine currencies in equal parts. The basket "
            "includes the currencies we hold, so part of the share is built in. That is why the "
            "coin result is beside it.",
            counts,
            "This table is the middle forecast on the days with that many positions, made from "
            "past prices only.",
            f"Positions were held on {share(facts['days_held'])} of days. If every open position "
            "had met its own stress jump at the same fixing, the most the account could have lost "
            f"was {facts['all_jump_loss']:.1%}, on {facts['all_jump_date']}. That is an extreme "
            "case, because buys and sells would all have to lose together. No limit in the rules "
            "covers it. The limits on exposure apply to new orders, so price moves can carry open "
            f"positions past {limits['net_dollar']:.0%}.",
        ]
    )


def write_report(study: Study, rules: dict, folder: Path = REPORTS) -> Path:
    facts = summary(study, rules)
    result = study.result
    limits = rules["limits"]
    months = metrics.monthly_returns(result.dates, result.equity)
    title = "Final test" if study.period == "final" else "Development period"
    parts = [
        f"# {title}: {study.start} to {study.end}",
        headline(facts),
        "Written by `showwork`. Returns are above cash, from a starting balance of $1,000,000.",
        reading_section(study, facts),
        "## Claims made before looking",
        table(
            ["#", "Claim", "Result", "Detail"],
            [
                [c["id"], c["claim"], "Pass" if c["passed"] else "Fail", c["detail"]]
                for c in claims(study, rules)
            ],
        ),
        "## Results against our targets and limits",
        table(
            ["Measure", "Result", "Target or limit"],
            [
                ["Yearly return", percent(facts["yearly_return"]), "above zero"],
                [
                    "Months that reached the target",
                    share(facts["months_hit"] / facts["months"]),
                    f"{rules['target']['monthly']:.2%} in at least half of them",
                ],
                [
                    "Largest fall",
                    percent(facts["largest_drawdown"]),
                    f"pause at {limits['flat_drawdown']:.0%}, "
                    f"stop at {limits['retire_drawdown']:.0%}",
                ],
                [
                    "Worst loss on one trade",
                    f"{facts['worst_trade_loss']:.2%} of the balance",
                    f"planned {facts['planned_trade_loss']:.1%}, "
                    f"in a jump {facts['stress_trade_loss']:.0%}",
                ],
                ["Win rate", share(facts["win_rate"]), "no target"],
                ["Trades", facts["trades"], "no target"],
                [
                    "Average win and loss",
                    f"{dollars(facts['average_win'])} and {dollars(facts['average_loss'])}",
                    "no target",
                ],
                ["Yearly swing (volatility)", f"{facts['yearly_volatility']:.1%}", "no target"],
                ["Sharpe ratio", f"{facts['sharpe']:.2f}", "no target"],
                ["Trading costs", dollars(facts["costs"]), "included"],
                ["Financing markup", dollars(facts["financing"]), "included"],
                [
                    "Average exposure",
                    f"{facts['average_exposure']:.2f} times the balance",
                    "at most 1.5",
                ],
                ["Days at half size or less", share(facts["half_size_share"]), "no target"],
                ["Wins for each dollar lost", number(facts["profit_factor"]), "above 1.00"],
            ],
        ),
        "## Compared with simple choices",
        table(
            ["Choice", "Total return"],
            [
                ["This system", percent(total_return(result))],
                ["Cash", percent(0.0)],
                ["Hold all nine currencies, no skill", percent(total_return(study.hold_all))],
                ["Carry alone", percent(total_return(study.carry_only))],
                ["Trend alone", percent(total_return(study.trend_only))],
            ],
        ),
        "The simple choices use the same size rules, stops and costs, without the account pauses. "
        f"They hold more: holding all nine averages {facts['hold_all_exposure']:.2f} times the "
        f"balance, against {facts['average_exposure']:.2f} for this system. Losing less partly "
        "means holding less.",
        "## Did each factor help?",
        table(
            [
                "Factor",
                "Gain from having it",
                "Likely range",
                "Fair share",
                "Fakes beaten",
                "From its best year",
                "Corrected p",
                "Verdict",
                "Next step",
            ],
            [
                [
                    f["name"],
                    percent(f["removal_lift"], 2),
                    f"{percent(f['removal_low'], 2)} to {percent(f['removal_high'], 2)}",
                    percent(f["fair_share"], 2),
                    f"{f['fakes_beaten']} of {f['fakes']}",
                    best_year(f),
                    f"{f['p_holm']:.3f}",
                    f["verdict"],
                    f["next_step"],
                ]
                for f in study.evidence.factors
            ],
        ),
        "Gains are yearly. The gain from having a factor can mislead, because any extra vote "
        "changes how often two votes agree. The fakes have the same votes on the wrong dates, "
        "so beating them is the fairer test. A gain that comes mostly from one year is one event, "
        "not a habit. Over 100% means the other years lost money together.",
        'Next step is a label, written after the development result: Advance needs "Better than '
        'luck" and a fair share above zero. Retire needs "No better than luck" and a fair share '
        "of zero or less. Everything else is Watch. It never changes a trade.",
        *money_sections(study.money),
        "## If trading cost more",
        table(
            ["Costs", "Total return"],
            [[f"{c['multiple']} times", percent(c["total_return"])] for c in study.cost_check],
        ),
        "## One bet or many?",
        dollar_section(dollar_facts(study.market, result, rules), limits),
        "## Profit by year",
        table(
            [
                "Year",
                "From prices",
                "From interest",
                "Costs",
                "Return",
                "Largest fall",
                "Trades closed",
            ],
            [
                [
                    y["year"],
                    dollars(y["price"]),
                    dollars(y["interest"]),
                    dollars(-y["costs"]),
                    percent(y["return"]),
                    percent(y["largest_drawdown"]),
                    y["trades_closed"],
                ]
                for y in metrics.yearly_table(result.dates, result)
            ],
        ),
        "Interest is after the financing markup.",
        "## Profit by month",
        month_grid(months),
    ]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{study.period}.md"
    path.write_text("\n\n".join(parts) + "\n", encoding="utf-8")
    return path


MONEY_COLUMNS = {
    "price": "Price moves",
    "interest": "Interest before financing",
    "costs": "Trading costs",
    "markup": "Financing markup",
    "net": "Net result",
}


def money_sections(money: dict) -> list[str]:
    """Where the money went, and whether the safety rules helped."""
    factors, system, storms = money["factors"], money["system"], money["storms"]
    split = [*factors["rows"], {"name": "All five", **factors["total"]}]
    return [
        "## Where did the money go?",
        money["answer"],
        table(
            ["Line", "Amount"],
            [[name, dollars(money["bridge"][key])] for key, name in MONEY_COLUMNS.items()],
        ),
        f"{money['label']} The same is true of the next four parts.",
        "### The same split for each factor",
        factors["answer"],
        table(
            ["Factor", *MONEY_COLUMNS.values()],
            [[row["name"], *(dollars(row[key]) for key in MONEY_COLUMNS)] for row in split],
        ),
        "These are fair shares: every mix of the five factors is tried, and each line is split "
        "between them. Fair shares run without the account limits and add up to "
        f"{dollars(factors['total']['net'])}. The result above includes the limits and is "
        f"{dollars(money['bridge']['net'])}.",
        "### The whole system against its fakes",
        f"{system['answer']} The net result of the middle fake was "
        f"{dollars(system['middle_fake'])}. The real one was {dollars(system['real_net'])}. "
        "Both are without the account limits.",
        "### Did the safety rules help?",
        money["rules"]["answer"],
        table(
            ["Rule", "With it", "Without it", "Likely effect", "What it did", "Verdict"],
            [
                [
                    row["name"],
                    percent(row["return_with"]),
                    percent(row["return_without"]),
                    f"{percent(row['effect_low'])} to {percent(row['effect_high'])}",
                    row["what_it_did"],
                    row["word"],
                ]
                for row in money["rules"]["rows"]
            ],
        ),
        "Each row replays the whole period with one rule off. The likely effect is the 95% range "
        "for the return with the rule minus the return without it. The verdict is never used if "
        "the rule never acted, helped if the whole range is above zero, hurt if it is all below "
        "zero, and can't tell otherwise. The rules affect each other, so the rows do not add up. "
        "No rule was changed because of this table.",
        "### Storm, one storm at a time",
        storms["answer"],
        table(
            ["From", "To", "Stormy days", "Gain"],
            [
                *([e["from"], e["to"], e["days"], dollars(e["gain"])] for e in storms["episodes"]),
                ["Days outside the storms", "", "", dollars(storms["between"])],
                ["Total", "", "", dollars(storms["total"])],
            ],
        ),
        "The gain is the result with Storm's votes minus the result without them, without the "
        "account limits. It is not Storm's fair share, which also gives credit to the factors "
        "that voted with it. A vote fills one fixing later, so each storm is counted until two "
        "fixings after its last stormy day.",
    ]


def month_grid(months: list[tuple[str, float]]) -> str:
    names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    found = dict(months)
    years = sorted({month[:4] for month, _ in months})
    rows = [
        [year, *(percent(found.get(f"{year}-{number:02d}")) for number in range(1, 13))]
        for year in years
    ]
    return table(["Year", *names], rows).replace(" none ", "  ")
