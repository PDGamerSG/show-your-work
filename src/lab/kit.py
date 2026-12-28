"""Test a trading rule that you wrote: `uv run lab rule examples/rules/slow_average.py`.

The file holds a name, one plain sentence and a function `signal(view)`. We call the function once
for each fixing, in order. `view` holds that day and the days before it. Later days are not in it,
so most ways of looking ahead by accident cannot happen. The guide is docs/ADD_A_RULE.md.

Running a file runs its code. Only run files that you trust.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import textwrap
import traceback
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass, fields, replace
from datetime import date, timedelta
from functools import cache, partial
from pathlib import Path
from statistics import NormalDist
from types import CodeType, ModuleType

import numpy as np

from lab.calendar import open_days
from lab.families import MONTH, WEEK, best_against_worst, interest_gap, looks, side
from lab.signals import Bench, facts, open_bench, votes_from_net
from showwork import data as project_data
from showwork.audit import check_books
from showwork.engine import prepare, run
from showwork.evidence import fake_rank, in_batches, offsets
from showwork.freeze import check
from showwork.metrics import drawdown, yearly_return
from showwork.rules import ROOT, RULES_FILE, load_rules, with_changes
from showwork.study import period_dates, total_return
from showwork.types import CURRENCIES, FACTORS, Market, Result

WIDTH = 88  # characters in a line of text
CUTS = 40  # dates at which the peeking check scrambles everything later
FAKES = 300
WORKERS = 3  # processes that trade the fakes
TRIES = ROOT / ".lab" / "tries.json"  # git ignores this folder
OUR_FILES = tuple(ROOT / name for name in ("data", "reports", "web"))
CODE_FILES = (".py", ".pyc", ".pth", ".so", ".pyd", ".dylib")
WORDS = {-1: "sell", 0: "stay out", 1: "buy"}
USED_BEFORE = (
    "The final years have been used before: by our own final test and by every test in the Lab. "
    "A good result here is not proof."
)


class RuleProblem(ValueError):
    """A check failed. The message says what to fix."""


# What a rule can see


@dataclass(frozen=True, slots=True)
class View:
    """What was public at one fixing. Every table is [fixings so far, 9 currencies].

    Row -1 is today and row -2 is the fixing before it. The columns follow `currencies`. NaN means
    not known. A helper gives nine numbers, and NaN where the past is too short.
    """

    date: date
    price: np.ndarray  # US dollars for one unit of the currency
    gap: np.ndarray  # its interest rate minus the dollar's, percent a year
    real_price: np.ndarray  # price after inflation. Compare it only with its own past
    crowd: np.ndarray  # speculators' net position, as a share of all open contracts
    last: np.ndarray  # what your rule answered at the fixing before. It starts as nine zeros
    new_week: bool  # today is the first fixing of a week
    new_month: bool  # today is the first fixing of a month
    month_end: bool  # today is the last fixing of a month, from the calendar known in advance
    currencies = CURRENCIES

    def _past(self, days: int, table: np.ndarray | None) -> np.ndarray:
        """The last `days` rows of a table. Rows from before the data are NaN."""
        if isinstance(days, bool) or not isinstance(days, int | np.integer) or days < 1:
            raise ValueError(f"days must be a whole number from 1, not {days!r}")
        table = self.price if table is None else table
        if len(table) >= days:
            return table[-days:]
        return np.vstack([np.full((days - len(table), table.shape[1]), np.nan), table])

    def average(self, days: int, table: np.ndarray | None = None) -> np.ndarray:
        """The average of the last `days` fixings, today included."""
        return self._past(days, table).mean(axis=0)

    def highest(self, days: int, table: np.ndarray | None = None) -> np.ndarray:
        """The highest of the last `days` fixings, today included."""
        return self._past(days, table).max(axis=0)

    def lowest(self, days: int, table: np.ndarray | None = None) -> np.ndarray:
        """The lowest of the last `days` fixings, today included."""
        return self._past(days, table).min(axis=0)

    def change(self, days: int) -> np.ndarray:
        """The price change over `days` fixings. 0.02 is a rise of 2%."""
        past = self._past(days + 1, None)
        return past[-1] / past[0] - 1

    def moves(self, days: int) -> np.ndarray:
        """The last `days` price changes from one fixing to the next: [days, 9]."""
        past = self._past(days + 1, None)
        return past[1:] / past[:-1] - 1

    def side(self, values: np.ndarray) -> np.ndarray:
        """1 where a number is above zero, -1 where it is below, 0 at zero and at NaN."""
        return side(values)

    def best_against_worst(self, score: np.ndarray, count: int) -> np.ndarray:
        """1 for the `count` highest scores, -1 for the `count` lowest, 0 for the rest."""
        return best_against_worst(np.asarray(score, dtype=float)[None], count)[0]


@cache
def is_month_end(day: date) -> bool:
    return open_days(day + timedelta(days=1), day + timedelta(days=10))[0].month != day.month


def views(market: Market, stale: int, rows: range) -> Iterator[tuple[int, dict]]:
    """The fields of a view for each row. Its tables are filled one row at a time.

    A rule gets a slice of these tables. The rows after today are still NaN, so even the whole
    table behind the slice holds nothing from the future.
    """
    with np.errstate(invalid="ignore"):
        crowd = np.where(market.crowd_age <= stale, market.crowd, np.nan)
    source = {
        "price": market.price,
        "gap": interest_gap(market, stale),
        "real_price": np.exp(market.real_rate),
        "crowd": crowd,
    }
    seen = {name: np.full(table.shape, np.nan) for name, table in source.items()}
    week, month = looks(market.dates, WEEK), looks(market.dates, MONTH)
    filled = 0
    for t in rows:
        found = {}
        for name, table in source.items():
            seen[name][filled : t + 1] = table[filled : t + 1]
            found[name] = seen[name][: t + 1]
            found[name].flags.writeable = False
        filled = t + 1
        day = market.dates[t]
        yield (
            t,
            {
                "date": day,
                "new_week": bool(week[t]),
                "new_month": bool(month[t]),
                "month_end": is_month_end(day),
                **found,
            },
        )


# Loading a file and asking it


@dataclass(frozen=True)
class RuleFile:
    path: Path
    code: CodeType
    name: str
    idea: str
    enter: int  # net votes that open a position
    most: int  # the largest answer


def _line(error: BaseException, path: Path) -> str:
    """Where in the rule file it went wrong."""
    lines = [f.lineno for f in traceback.extract_tb(error.__traceback__) if f.filename == str(path)]
    if isinstance(error, SyntaxError) and error.filename == str(path):
        lines = [error.lineno]
    where = f" in line {lines[-1]}" if lines else ""
    return f"{where}: {type(error).__name__}: {error}"


_ours: set[str] = set()  # modules that were loaded before any rule ran


def _forget_helpers() -> None:
    """Unload what the last run imported, so a helper file also starts again on the new data.

    Without this, a helper that loads the market once would keep the real prices, and a peek
    through it would pass. Installed packages stay: they hold no market data.
    """
    installed = tuple({os.path.abspath(p) for p in (sys.prefix, sys.base_prefix)})
    for name in set(sys.modules) - _ours:
        file = getattr(sys.modules[name], "__file__", None)
        if file and not os.path.abspath(file).startswith(installed):
            del sys.modules[name]


def _execute(code: CodeType, path: Path) -> dict:
    """Run the file from the top. A fresh start each time, so it cannot remember an earlier run."""
    if not _ours:
        _ours.update(sys.modules)
    _forget_helpers()
    module = ModuleType("rule_file")
    module.__file__ = str(path)
    sys.modules["rule_file"] = module
    try:
        exec(code, module.__dict__)
    except Exception as error:
        raise RuleProblem(f"{path.name} stopped{_line(error, path)}") from error
    return module.__dict__


def load(path: Path, market: Market) -> RuleFile:
    """Read a rule file and check that it has every part."""
    path = Path(path).resolve()
    if not path.is_file():
        raise RuleProblem(f"There is no file {path}")
    try:
        code = compile(path.read_text(encoding="utf-8"), str(path), "exec")
    except (SyntaxError, ValueError) as error:
        raise RuleProblem(f"Python cannot read {path.name}{_line(error, path)}") from error
    with only_this(market):
        space = _execute(code, path)
    for part, example in (("NAME", '"Slow average"'), ("IDEA", '"Buy above the average price."')):
        if not isinstance(space.get(part), str) or not space[part].strip():
            raise RuleProblem(f"{path.name} needs a line like: {part} = {example}")
    if not callable(space.get("signal")):
        raise RuleProblem(f"{path.name} needs a function that starts with: def signal(view):")
    enter = space.get("ENTER", 1)
    if type(enter) is not int or not 1 <= enter <= len(FACTORS):
        raise RuleProblem(f"ENTER must be a whole number from 1 to 5, not {enter!r}")
    most = len(FACTORS) if "ENTER" in space else 1
    return RuleFile(path, code, space["NAME"].strip(), space["IDEA"].strip(), enter, most)


_shown: Market | None = None  # the market that the project's loader gives while a rule runs
_opened: set[str] | None = None  # files opened meanwhile
_watching = False


def _stand_in(*_, **__) -> Market:
    return _shown


def _watch(event: str, args: tuple) -> None:
    if _opened is None:
        return
    if event == "socket.connect":
        _opened.add("the network")
    elif event == "open" and isinstance(args[0], str | bytes):
        _opened.add(os.path.abspath(os.fsdecode(args[0])))


def _swap(old: Callable, new: Callable) -> None:
    for module in list(sys.modules.values()):
        space = getattr(module, "__dict__", {})
        if space.get("load_market") is old:
            space["load_market"] = new


@contextmanager
def only_this(market: Market) -> Iterator[set[str]]:
    """While a rule runs, the project's own loader gives it `market`, scrambled or not.

    So a rule that loads the whole market meets the same peeking check. We also note which files
    it opens, because we cannot scramble those. An audit hook cannot be removed, so there is one.
    """
    global _shown, _opened, _watching
    if not _watching:
        sys.addaudithook(_watch)
        _watching = True
    real = project_data.load_market
    _shown, _opened = market, set()
    _swap(real, _stand_in)
    try:
        yield _opened
    finally:
        _swap(_stand_in, real)
        _shown, _opened = None, None


def outside(opened: set[str]) -> list[str]:
    """Files with data that a rule opened. Python's own files and rules.toml do not count."""
    installed = tuple({os.path.abspath(p) for p in (sys.prefix, sys.base_prefix)})
    return sorted(
        name
        for name in opened
        if not name.endswith(CODE_FILES)
        and not name.startswith(installed)
        and name not in (str(RULES_FILE), os.devnull)
    )


def complaint(answer: object, day: date, most: int) -> str:
    """What is wrong with an answer, and what to do."""
    start = f"On {day}, signal(view) "
    if answer is None:
        return start + "gave nothing. Does every path end with a return?"
    try:
        values = np.asarray(answer)
    except ValueError:
        values = np.asarray(None)
    if values.shape != (len(CURRENCIES),):
        shape = f"the shape {values.shape}" if values.shape else repr(answer)
        return (
            f"{start}gave {shape}. It must give 9 numbers, one for each currency. "
            "To stay out of all, return np.zeros(9)."
        )
    if values.dtype.kind not in "biuf":
        return start + "gave something that is not a number."
    for code, value in zip(CURRENCIES, values.tolist(), strict=True):
        if value != value:
            return (
                f"{start}gave NaN for {code}. An input is not known on that day, or the past is "
                "too short. view.side(...) turns NaN into 0."
            )
        if value != round(value) if np.isfinite(value) else True:
            return (
                f"{start}gave {value:g} for {code}. Use whole numbers. "
                "view.side(...) turns any number into -1, 0 or 1."
            )
        if abs(value) > most:
            help_ = "" if most > 1 else " For votes from -5 to 5, add a line such as ENTER = 2."
            return f"{start}gave {value:g} for {code}. Use numbers from -{most} to {most}.{help_}"
    raise AssertionError("This answer is fine")


def ask(rule: RuleFile, market: Market, stale: int, rows: range) -> tuple[np.ndarray, set[str]]:
    """Call the rule once for each of these rows, in order. Other rows are 0."""
    net = np.zeros((len(market.dates), len(CURRENCIES)), dtype=int)
    last = np.zeros(len(CURRENCIES), dtype=int)
    last.flags.writeable = False
    with only_this(market) as opened, np.errstate(all="ignore"):
        signal = _execute(rule.code, rule.path)["signal"]
        for t, found in views(market, stale, rows):
            try:
                given = signal(View(last=last, **found))
            except Exception as error:
                raise RuleProblem(
                    f"On {found['date']}, signal(view) stopped{_line(error, rule.path)}"
                ) from error
            try:
                answer = np.asarray(given)
                good = (
                    answer.shape == last.shape
                    and answer.dtype.kind in "biuf"
                    and (np.abs(answer.astype(float)) <= rule.most).all()
                    and (answer == np.rint(answer.astype(float))).all()
                )
            except ValueError:
                good = False
            if not good:
                raise RuleProblem(complaint(given, found["date"], rule.most))
            last = answer.astype(int)
            last.flags.writeable = False
            net[t] = last
    return net, opened


# Does it peek?


def locked(market: Market) -> Market:
    """Make the tables read-only, so that a rule cannot change the prices it is traded on."""
    for item in fields(market):
        if item.name != "dates":
            getattr(market, item.name).flags.writeable = False
    return market


def scramble(market: Market, cut: int, rng: np.random.Generator) -> Market:
    """Replace every number after row `cut`: rows in a new order, each number times 0.2 to 4.5."""

    def mixed(table: np.ndarray) -> np.ndarray:
        table = table.copy()
        later = table[cut + 1 :]
        size = np.exp(rng.uniform(-1.5, 1.5, later.shape))
        table[cut + 1 :] = later[rng.permutation(len(later))] * size
        return table

    names = [item.name for item in fields(market) if item.name != "dates"]
    return locked(replace(market, **{name: mixed(getattr(market, name)) for name in names}))


def check_peeking(
    rule: RuleFile, market: Market, stale: int, net: np.ndarray, asked: range, period: slice
) -> int:
    """Ask again with a scrambled future, at many dates. No signal up to the date may change."""
    again, _ = ask(rule, market, stale, asked)
    if not np.array_equal(again, net):
        t, j = np.argwhere(again != net)[0]
        raise RuleProblem(
            f"The rule is not steady. On {market.dates[t]} it said {net[t, j]:+d} for "
            f"{CURRENCIES[j]}, and {again[t, j]:+d} when we asked again with the same data. "
            "If it uses random numbers, give them a fixed seed."
        )
    cuts = np.unique(np.linspace(period.start, period.stop - 2, CUTS).astype(int)).tolist()
    for cut in cuts:
        other = scramble(market, cut, np.random.default_rng(cut))
        try:
            changed, _ = ask(rule, other, stale, range(asked.start, cut + 1))
        except RuleProblem as error:
            raise RuleProblem(
                f"The rule peeks. It works, but not after we changed only the data after "
                f"{market.dates[cut]}. {error}"
            ) from error
        different = np.argwhere(changed[: cut + 1] != net[: cut + 1])
        if len(different):
            t, j = different[0]
            raise RuleProblem(
                f"The rule peeks. On {market.dates[t]} its signal for {CURRENCIES[j]} was "
                f"{_say(net[t, j])}. We then changed only the data after {market.dates[cut]}, and "
                f"it became {_say(changed[t, j])}. A signal may only use its own day and earlier "
                "days. Take everything from `view`."
            )
    return len(cuts)


def _say(value: int) -> str:
    return f"{value:+d} ({WORDS[int(np.sign(value))]})" if value else "0 (stay out)"


# Trading it


def one_later(net: np.ndarray) -> np.ndarray:
    """Every signal arrives one fixing late."""
    late = np.zeros_like(net)
    late[1:] = net[:-1]
    return late


def replay(bench: Bench, net: np.ndarray, period: str, enter: int, **options) -> Result:
    """Like `bench.trade`, with the engine's other options."""
    rules = with_changes(bench.rules, **{"decision.enter_votes": enter})
    start, end = period_dates(rules, period)
    votes = votes_from_net(net)
    result = run(bench.market, votes, rules, start, end, prepared=bench.prepared, **options)
    check_books(bench.market, result, rules)
    return result


def measure(bench: Bench, net: np.ndarray, period: str, enter: int) -> dict:
    result = bench.trade(net, period, enter_votes=enter)
    limit = bench.rules["limits"]["retire_drawdown"]
    lost = np.flatnonzero(drawdown(result.equity) <= -limit)
    late = bench.trade(one_later(net), period, enter_votes=enter)
    twice = replay(bench, net, period, enter, cost_multiple=2.0)
    return {
        **facts(result),
        "twice_the_costs": round(total_return(twice), 5),
        "one_fixing_later": round(total_return(late), 5),
        "loss_limit": limit,
        "closed_on": result.dates[lost[0]].isoformat() if len(lost) else None,
    }


def _fake_batch(shifts: list[int], *, market, net, rows, rules, start, end) -> list[float]:
    prepared = prepare(market, rules)
    years = []
    for shift in shifts:
        moved = net.copy()
        moved[rows] = np.roll(net[rows], shift, axis=0)
        votes = votes_from_net(moved)
        result = run(market, votes, rules, start, end, account_limits=False, prepared=prepared)
        years.append(yearly_return(result.returns))
    return years


def against_fakes(bench: Bench, net: np.ndarray, period: str, enter: int) -> dict:
    """The same signals on the wrong dates, as in `showwork.evidence`: account pauses are off.

    `real`, `middle`, `top_5` and the rest are average yearly returns.
    """
    rows = bench.rows(period)
    real = yearly_return(replay(bench, net, period, enter, account_limits=False).returns)
    if (net[rows] == net[rows.start]).all():  # moving it in time changes nothing
        return {"fakes": 0, "real": round(real, 6)}
    changes = {"decision.enter_votes": enter, "evidence.fakes": FAKES}
    rules = with_changes(bench.rules, **changes)
    start, end = period_dates(rules, period)
    job = partial(
        _fake_batch, market=bench.market, net=net, rows=rows, rules=rules, start=start, end=end
    )
    shifts = offsets(rows.stop - rows.start, rules).tolist()
    years = np.concatenate(in_batches(job, shifts, WORKERS))
    beaten, p = fake_rank(real, years)
    return {
        "fakes": len(years),
        "real": round(real, 6),
        "beaten": beaten,
        "p": round(p, 5),
        "middle": round(float(np.median(years)), 6),
        "top_5": round(float(np.percentile(years, 95)), 6),
        "average": round(float(years.mean()), 6),
        "spread": round(float(years.std(ddof=1)), 6),
    }


def lucky(tries: int, fakes: dict) -> dict:
    """What the best of many tries without skill would look like. A rough guide.

    `best` is the middle result for the best of `tries` independent draws from a bell curve with
    the fakes' average and spread. `chance` is how often at least one does as well as this rule.
    """
    middle = NormalDist().inv_cdf(0.5 ** (1 / tries))
    return {
        "best": round(fakes["average"] + fakes["spread"] * middle, 6),
        "chance": round(1 - (1 - fakes["p"]) ** tries, 4),
    }


# Counting the tries


def read_tries(path: Path) -> list[dict]:
    if not path.exists():
        return []
    try:
        tries = json.loads(path.read_text(encoding="utf-8"))["tries"]
        if not all(isinstance(entry["id"], str) and entry["final"] is not None for entry in tries):
            raise ValueError
    except (ValueError, KeyError, TypeError):
        raise RuleProblem(
            f"{path} is broken, so the tries cannot be counted. Repair it. If you delete it, "
            "the count starts again at zero and is too low."
        ) from None
    return tries


def write_tries(path: Path, tries: list[dict]) -> None:
    path.parent.mkdir(exist_ok=True)
    new = path.with_suffix(".new")
    new.write_text(json.dumps({"tries": tries}, indent=2) + "\n", encoding="utf-8")
    new.replace(path)


def count_try(path: Path, rule: RuleFile, signals: np.ndarray, yearly: float) -> dict:
    """Add this try, unless the same practice signals were tried before."""
    made_of = signals.astype(np.int8).tobytes() + bytes([rule.enter])
    key = hashlib.sha256(made_of).hexdigest()[:16]
    tries = read_tries(path)
    new = all(entry["id"] != key for entry in tries)
    if new:
        tries.append(
            {
                "id": key,
                "name": rule.name,
                "file": rule.path.name,
                "first": date.today().isoformat(),
                "practice_yearly": yearly,
                "final": [],
            }
        )
        write_tries(path, tries)
    return {"id": key, "count": len(tries), "new": new}


def note_final(path: Path, key: str) -> int:
    """Write down that the final years were opened. Returns how many tries have opened them."""
    tries = read_tries(path)
    next(entry for entry in tries if entry["id"] == key)["final"].append(date.today().isoformat())
    write_tries(path, tries)
    return sum(bool(entry["final"]) for entry in tries)


# All steps in order


def study(rule: RuleFile, bench: Bench, period: str, first: int) -> tuple[dict, np.ndarray]:
    """Check one period and trade it. The rule is asked from row `first`."""
    market, stale = bench.market, bench.rules["decision"]["max_stale_days"]
    rows = bench.rows(period)
    asked = range(first, rows.stop)
    net, opened = ask(rule, market, stale, asked)
    files = outside(opened)
    for name in files:
        if any(Path(name).is_relative_to(folder) for folder in OUR_FILES):
            raise RuleProblem(
                f"The rule opened {Path(name).relative_to(ROOT)}. That file holds later days, "
                "and the peeking check cannot scramble it. Take everything from `view`."
            )
    cuts = check_peeking(rule, market, stale, net, asked, rows)
    inside = net[rows]
    everything = np.ones_like(net)
    return {
        "years": [day.year for day in period_dates(bench.rules, period)],
        "fixings": len(inside),
        "buy": round(float((inside > 0).mean()), 4),
        "sell": round(float((inside < 0).mean()), 4),
        "out": round(float((inside == 0).mean()), 4),
        "peeking_dates": cuts,
        "opened": files,
        "rule": measure(bench, net, period, rule.enter),
        "ours": measure(bench, bench.net, period, bench.rules["decision"]["enter_votes"]),
        "always_buy": measure(bench, everything, period, 1),
        "luck": against_fakes(bench, net, period, rule.enter),
    }, net


def test_rule(path: Path, *, final: bool = False, tries: Path | None = None) -> dict:
    """Everything the command prints. The final years are not even loaded without `final`."""
    tries = tries or TRIES
    check(ROOT)  # the engine, the costs and the data are the published ones
    rules = load_rules()
    market = locked(project_data.load_market(rules))
    bench = Bench(rules, market, prepare(market, rules))
    rule = load(path, market)
    read_tries(tries)  # a broken count file must stop us before the work, not after it
    rows = bench.rows("development")
    practice, net = study(rule, bench, "development", rows.start)
    counted = count_try(tries, rule, net[rows], practice["luck"]["real"])
    if practice["luck"]["fakes"]:
        counted |= lucky(counted["count"], practice["luck"])
    found = {
        "ok": True,
        "file": str(path),
        "name": rule.name,
        "idea": rule.idea,
        "enter": rule.enter,
        "tries": counted,
        "periods": {"development": practice},
    }
    if final:
        opened = note_final(tries, counted["id"])  # written before any final day is read
        whole = open_bench(rules)
        locked(whole.market)
        found["periods"]["final"], _ = study(rule, whole, "final", rows.start)
        found["final_note"] = USED_BEFORE
        found["final_tries"] = opened
    return found


test_rule.__test__ = False  # not a test for pytest


# Words


def _percent(value: float | None, digits: int = 1, sign: str = "+") -> str:
    if value is None:
        return "none"
    value = round(value, digits + 2) + 0.0  # no -0.0%
    return f"{value:{sign if value else ''}.{digits}%}"


def _table(period: dict) -> list[str]:
    columns = [period[name] for name in ("rule", "ours", "always_buy")]
    lines = [f"{'':<28}{'This rule':>12}{'Our system':>12}{'Always buy':>12}"]
    for name, key, show in (
        ("Total return", "total_return", _percent),
        ("Largest fall", "largest_fall", _percent),
        ("Trades", "trades", "{:,}".format),
        ("Trades that won", "win_rate", partial(_percent, digits=0, sign="")),
        ("Costs on $1,000,000", "costs", "${:,}".format),
        ("Return at twice the costs", "twice_the_costs", _percent),
        ("Return one fixing later", "one_fixing_later", _percent),
    ):
        lines.append(f"{name:<28}" + "".join(f"{show(column[key]):>12}" for column in columns))
    for name, column in zip(("This rule", "Our system", "Always buy"), columns, strict=True):
        if column["closed_on"]:
            limit = f"{column['loss_limit']:.0%}"
            lines.append(f"{name} hit the {limit} loss limit on {column['closed_on']} and stopped.")
    return lines


def _luck(luck: dict) -> list[str]:
    title = f"Against {luck['fakes']} fakes: the same signals on the wrong dates"
    if not luck["fakes"]:
        return [
            "Against fakes",
            "The signal never changes, so moving it in time gives the same trades. This test",
            "cannot tell skill from luck here.",
        ]
    beaten, count = luck["beaten"], luck["fakes"]
    rare = "For one try, that is rare. Look at your number of tries below."
    verdict = rare if luck["p"] <= 0.05 else "Luck alone can do this."
    if 2 * beaten < count:
        verdict = "Most fakes did better."
    return [
        title,
        f"{'Average year, this rule':<28}{_percent(luck['real'], 2):>12}",
        f"{'Average year, middle fake':<28}{_percent(luck['middle'], 2):>12}",
        f"{'Best 5% of fakes start at':<28}{_percent(luck['top_5'], 2):>12}",
        f"It beat {beaten} of {count} fakes. {verdict}",
        "Here the account pauses are off, for the rule and for the fakes.",
    ]


def _tries(found: dict) -> list[str]:
    tries = found["tries"]
    count = tries["count"]
    again = "" if tries["new"] else " These signals were counted before."
    lines = [f"Tries on this computer: {count}.{again}"]
    if "best" in tries:
        many = "one try" if count == 1 else f"the best of {count} tries"
        lines += [
            f"With no skill at all, {many} would make about {_percent(tries['best'], 2)} a year.",
            f"This rule made {_percent(found['periods']['development']['luck']['real'], 2)}. "
            f"Chance that luck does as well at least once: {_percent(tries['chance'], 0, '')}.",
        ]
    return lines


def text(found: dict) -> str:
    lines = [found["name"], found["idea"]]
    for key, period in found["periods"].items():
        name = "Practice years" if key == "development" else "Final years"
        lines += ["", f"{name}, {period['years'][0]} to {period['years'][1]}"]
        if key == "final":
            lines += textwrap.wrap(found["final_note"], WIDTH)
            lines.append(f"Tries that have opened them on this computer: {found['final_tries']}.")
        lines += [
            f"Answers   {period['fixings']:,} fixings, 9 currencies: buy {period['buy']:.0%}, "
            f"sell {period['sell']:.0%}, out {period['out']:.0%}",
            f"Peeking   none found. We scrambled all later data at {period['peeking_dates']} dates",
        ]
        lines += [
            f"Note      it read {name}. The peeking check cannot look inside"
            for name in period["opened"]
        ]
        lines += ["", *_table(period), "", *_luck(period["luck"])]
        if key == "development":
            lines += ["", *_tries(found)]
    if "final" not in found["periods"]:
        lines += ["", "The final years stay closed. Add --final when you will change nothing more."]
    return "\n".join(lines)


def main(args: list[str]) -> int:
    parser = argparse.ArgumentParser(
        prog="lab rule",
        description="Test a trading rule that you wrote. Running a file runs its code, so only "
        "run files that you trust. The guide is docs/ADD_A_RULE.md.",
    )
    parser.add_argument("file", type=Path, help="for example examples/rules/slow_average.py")
    parser.add_argument(
        "--final", action="store_true", help="also open the final years, and write that down"
    )
    parser.add_argument("--json", action="store_true", help="print the numbers for a program")
    options = parser.parse_args(args)
    try:
        found = test_rule(options.file, final=options.final)
    except RuleProblem as problem:
        if options.json:
            print(json.dumps({"ok": False, "file": str(options.file), "problem": str(problem)}))
        else:
            print(textwrap.fill(f"Stopped: {problem}", WIDTH), file=sys.stderr)
        return 1
    print(json.dumps(found, indent=2) if options.json else text(found))
    return 0
