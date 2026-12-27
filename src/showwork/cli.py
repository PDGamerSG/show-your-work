"""The commands: showwork backtest, explain, verify, drills, classroom, freeze, final, web."""

from __future__ import annotations

import argparse
import sys
from datetime import date

from showwork.drills import run_drills
from showwork.explain import nearest_flip, reading_text, sentence
from showwork.export import WEB_DATA, export_classroom, export_index, export_period
from showwork.freeze import finish_final, freeze, start_final
from showwork.report import write_report
from showwork.rules import ROOT, load_rules
from showwork.study import replay_period, run_study
from showwork.types import CURRENCIES, FACTORS
from showwork.verify import differences, expected_files

MOST_LINES = 20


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
    export_classroom()
    export_index(rules)


def final(rules: dict, args) -> None:
    start_final(ROOT, reason=args.reason)
    finish_final(ROOT, full_run(rules, "final"))
    export_index(rules)
    print("Receipt: final_receipt.json")


def explain(rules: dict, args) -> None:
    period = "development" if args.day <= rules["periods"]["development_end"] else "final"
    replay = replay_period(rules, period)
    decision = next(
        (d for d in replay.result.decisions if d.day == args.day and d.currency == args.currency),
        None,
    )
    if decision is None:
        raise LookupError(f"No decision for {args.currency} on {args.day}. Try a weekday.")
    row = replay.market.dates.index(args.day)
    readings = replay.votes.reading[row, CURRENCIES.index(args.currency)]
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


def verify(rules: dict, args) -> None:
    replay = replay_period(rules, args.period)
    result = replay.result
    print(
        f"Replayed {replay.start} to {replay.end} from the raw files: "
        f"{len(result.decisions):,} decisions, {len(result.trades):,} trades "
        f"and {len(result.dates):,} daily balances."
    )
    found = differences(expected_files(replay, rules), WEB_DATA / args.period)
    for line in found[:MOST_LINES]:
        print(f"  {line}")
    if len(found) > MOST_LINES:
        print(f"  and {len(found) - MOST_LINES:,} more")
    if found:
        places = "1 place" if len(found) == 1 else f"{len(found):,} places"
        raise RuntimeError(f"the page's files differ from the replay in {places}.")
    print("The page's files match all of them.")
    print("Not checked here: the factor tests, the simple choices and the claims.")


def drills(rules: dict, _args) -> None:
    results = run_drills(rules)
    for drill in results:
        print(f"{'CAUGHT' if drill['passed'] else 'MISSED'}  {drill['title']}")
        for label in ("injected", "without_control", "with_control"):
            print(f"        {label.replace('_', ' ').capitalize()}: {drill[label]}")
    if not all(drill["passed"] for drill in results):
        raise RuntimeError("At least one control did not work.")


def classroom(_rules: dict, _args) -> None:
    result = export_classroom()
    print("Did the programme work, or did we get lucky? All schools and scores are made up.")
    for example in result["examples"]:
        print(f"\n{example['name']}: {example['verdict'] or 'No verdict'}")
        if example["verdict"]:
            print(
                f"  Classes that joined grew {example['gap']:.1f} points more than the others. "
                f"That beat {example['fakes_beaten']} of {len(example['fakes'])} fakes "
                f"(p = {example['p']:.3f})."
            )
        else:
            print(f"  {example['reason']}")
        print(f"  The truth, because we invented it: it adds {example['effect']} points.")
    trap = result["trap"]
    print(f"\nThe trap. We invented {trap['worlds']} programmes that do nothing.")
    for label, key in (("whole classes", "by_class"), ("single pupils", "by_pupil")):
        rate = trap[key]
        print(
            f"  Shuffling {label} calls {rate['rate']:.1%} of them a success "
            f"(likely range {rate['low']:.1%} to {rate['high']:.1%})."
        )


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
    check_files = add("verify", verify, "replay a period and compare it with the page's files")
    check_files.add_argument("--period", choices=("development", "final"), default="development")
    add("drills", drills, "replay famous failures with each control off and on")
    add("classroom", classroom, "ask the same question about made-up school programmes")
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
