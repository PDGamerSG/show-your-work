"""The commands: showwork backtest, explain, drills, freeze, final, web."""

from __future__ import annotations

import argparse
import sys
from datetime import date

from showwork.audit import check_books
from showwork.data import load_market
from showwork.drills import run_drills
from showwork.engine import run
from showwork.explain import nearest_flip, reading_text, sentence
from showwork.export import export_index, export_period
from showwork.factors import cast_votes
from showwork.freeze import check, freeze, record_final
from showwork.report import write_report
from showwork.rules import ROOT, load_rules
from showwork.study import period_dates, run_study
from showwork.types import CURRENCIES, FACTORS

RECEIPT = ROOT / "final_receipt.json"


def full_run(rules: dict, period: str) -> list:
    print("Replaying the system, then 999 fakes for each factor. This takes under a minute.")
    study = run_study(rules, period)
    files = export_period(study, rules)
    report = write_report(study, rules)
    print(report.read_text(encoding="utf-8").split("\n\n")[1])
    for factor in study.evidence.factors:
        print(f"  {factor['name']:<6} {factor['verdict']}")
    print(f"Report: {report.relative_to(ROOT)}")
    return [report, *files]


def backtest(rules: dict, _args) -> None:
    full_run(rules, "development")
    export_index(rules)


def final(rules: dict, args) -> None:
    check(ROOT)
    if RECEIPT.exists() and not args.reason.strip():
        raise FileExistsError(
            "The final test has already run. To run it again, give a reason: --reason '...'"
        )
    files = full_run(rules, "final")
    record_final(ROOT, files, reason=args.reason)
    export_index(rules)
    print(f"Receipt: {RECEIPT.relative_to(ROOT)}")


def explain(rules: dict, args) -> None:
    period = "development" if args.day <= rules["periods"]["development_end"] else "final"
    if period == "final":
        check(ROOT)
        if not RECEIPT.exists():
            raise PermissionError("Days after 2016 stay closed until the final test has run.")
    start, end = period_dates(rules, period)
    market = load_market(rules, final=period == "final")
    votes = cast_votes(market, rules)
    result = run(market, votes, rules, start, end, keep_decisions=True)
    check_books(market, result, rules)
    decision = next(
        (d for d in result.decisions if d.day == args.day and d.currency == args.currency), None
    )
    if decision is None:
        raise LookupError(f"No decision for {args.currency} on {args.day}. Try a weekday.")
    readings = votes.reading[market.dates.index(args.day), CURRENCIES.index(args.currency)]
    print(sentence(decision, readings, rules))
    words = {1: "buy", -1: "sell", 0: "no view"}
    for factor, reading, vote in zip(FACTORS, readings, decision.votes, strict=True):
        print(f"  {factor:<6} {words[vote]:<8} {reading_text(factor, float(reading), vote)}")
    print(nearest_flip(decision, rules))
    if decision.weight:
        print(
            f"Size {abs(decision.weight):.1%} of the balance. Planned loss "
            f"{decision.planned_loss:.2%}, in a sudden jump {decision.stress_loss:.2%}."
        )


def drills(rules: dict, _args) -> None:
    results = run_drills(rules)
    for drill in results:
        print(f"{'CAUGHT' if drill['passed'] else 'MISSED'}  {drill['title']}")
        for label in ("injected", "without_control", "with_control"):
            print(f"        {label.replace('_', ' ').capitalize()}: {drill[label]}")
    if not all(drill["passed"] for drill in results):
        raise RuntimeError("At least one control did not work.")


def lock(_rules: dict, _args) -> None:
    record = freeze(ROOT)
    print(f"Frozen {len(record['files'])} files at commit {record['commit'][:7]}.")


def web(rules: dict, _args) -> None:
    export_index(rules)
    print("Updated the page's index and drills.")


def parser() -> argparse.ArgumentParser:
    main_parser = argparse.ArgumentParser(prog="showwork", description=__doc__)
    commands = main_parser.add_subparsers(required=True)

    def add(name, function, text):
        command = commands.add_parser(name, help=text)
        command.set_defaults(function=function)
        return command

    add("backtest", backtest, "run 2005 to 2016 and write its report")
    one_day = add("explain", explain, "say why the system did what it did on one day")
    one_day.add_argument("day", type=date.fromisoformat, help="for example 2008-10-08")
    one_day.add_argument("currency", type=str.upper, choices=CURRENCIES)
    add("drills", drills, "replay famous failures with each control off and on")
    add("freeze", lock, "record fingerprints of the rules, data and code")
    last = add("final", final, "run the locked final test, once")
    last.add_argument("--reason", default="", help="needed to run it a second time")
    add("web", web, "refresh the page's index and drills")
    return main_parser


def main() -> None:
    args = parser().parse_args()
    try:
        args.function(load_rules(), args)
    except (OSError, ValueError, LookupError, RuntimeError) as error:
        sys.exit(f"Stopped: {error}")


if __name__ == "__main__":
    main()
