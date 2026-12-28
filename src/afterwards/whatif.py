"""Try a change on the practice years. It writes nothing and never opens the final years."""

from __future__ import annotations

import json
import tomllib

from showwork.export import WEB_DATA
from showwork.freeze import check
from showwork.metrics import largest_drawdown, trade_summary
from showwork.rules import ROOT, load_rules, with_changes
from showwork.study import replay_period, total_return


def our_value(rules: dict, name: str) -> object:
    found = rules
    for key in name.split("."):
        if not isinstance(found, dict) or key not in found:
            raise LookupError(f"rules.toml has no setting called {name}")
        found = found[key]
    return found


def kind(value: object) -> object:
    """What sort of value it is: a list of numbers is not a number."""
    if isinstance(value, list):
        return [list, *{kind(item) for item in value}]
    return "number" if type(value) in (int, float) else type(value)


def read_change(rules: dict, text: str) -> tuple[str, object]:
    """'decision.enter_votes=3' -> ('decision.enter_votes', 3). Values are written as in TOML."""
    name, _, written = (part.strip() for part in text.partition("="))
    ours = our_value(rules, name)
    if name.split(".")[0] == "periods":
        raise ValueError("the years cannot be changed. This command replays practice only.")
    try:
        value = tomllib.loads(f"value = {written}")["value"]
    except tomllib.TOMLDecodeError:
        value = None
    whole_number = type(ours) is not int or type(value) is int
    if isinstance(ours, dict) or kind(value) != kind(ours) or not whole_number:
        raise ValueError(f"write {name} the way rules.toml does. Ours is {ours}.")
    return name, value


def practice(rules: dict) -> dict:
    result = replay_period(rules, "development").result
    trades = trade_summary(result)
    return {
        "return": total_return(result),
        "fall": largest_drawdown(result.dates, result.equity)[0],
        "trades": trades["trades"],
        "win_rate": trades["win_rate"],
    }


def try_changes(texts: list[str]) -> str:
    check(ROOT)  # "Our rules" must be the frozen ones
    rules = load_rules()
    changes = dict(read_change(rules, text) for text in texts)
    if not changes:
        raise ValueError("name a change, for example: afterwards try decision.enter_votes=3")
    before = practice(rules)
    try:
        after = practice(with_changes(rules, **changes))
    except (ArithmeticError, IndexError, ValueError) as error:
        raise ValueError(f"the system cannot trade with that value. {error}") from error

    tried = json.loads((WEB_DATA / "tuning.json").read_text(encoding="utf-8"))
    returns, best = tried["development"]["returns"], tried["outcome"]
    as_good = sum(value >= round(after["return"], 5) for value in returns)

    def line(name, key, style):
        shown = ["none" if row[key] is None else format(row[key], style) for row in (before, after)]
        return f"{name:<14}{shown[0]:>10}{shown[1]:>13}"

    return "\n".join(
        [
            "Practice years only. This changes nothing: rules.toml stays as it is.",
            *(f"  {name}: {our_value(rules, name)} -> {new}" for name, new in changes.items()),
            "",
            f"{'':<14}{'Our rules':>10}{'Your change':>13}",
            line("Total return", "return", "+.1%"),
            line("Largest fall", "fall", ".1%"),
            line("Trades", "trades", "d"),
            line("Win rate", "win_rate", ".0%"),
            "",
            f"{as_good} of the {len(returns)} mixes on the page looked at least as good.",
            f"The best of them made {best['best_practice']:+.1%} in practice. "
            f"Its final test result was {best['its_final']:+.1%}.",
            "So a better practice result does not show that a change is better.",
        ]
    )
