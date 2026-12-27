"""Compare the files the page reads with a fresh replay from the raw files.

This shows that nobody edited the results by hand. It cannot show that the code is right.
"""

from __future__ import annotations

import json
from pathlib import Path

from showwork import metrics
from showwork.export import balances, days, months, trades
from showwork.story import stories
from showwork.study import Replay, total_return
from showwork.types import FACTORS


def differences(expected: dict[str, object], folder: Path) -> list[str]:
    """One plain line for every value, missing row and extra row that does not match."""
    if not folder.is_dir():
        raise FileNotFoundError(f"There is nothing in {folder}. Run a backtest first.")
    lines = []
    for file, content in expected.items():
        lines += compare_file(folder / file, file, content)
    years = {f"days/{path.name}" for path in (folder / "days").glob("*.json")}
    lines += [f"{file}: the replay has no such year" for file in sorted(years - set(expected))]
    return lines


def expected_files(replay: Replay, rules: dict) -> dict[str, object]:
    """What the page's files should hold. Summary lists only the facts that need no factor test."""
    by_year = days(replay, rules)
    result = replay.result
    return {
        **{f"days/{year}.json": content for year, content in by_year.items()},
        "days.json": {"dates": [day for year in sorted(by_year) for day in by_year[year]]},
        "trades.json": trades(replay),
        "equity.json": balances(result),
        "months.json": months(result, rules),
        "stories.json": stories(replay, rules),
        "summary.json": {
            "end_balance": round(float(result.equity[-1]), 2),
            "total_return": total_return(result),
            **metrics.trade_summary(result),
        },
    }


def compare_file(path: Path, file: str, expected: object) -> list[str]:
    if not path.is_file():
        return [f"{file}: this file is missing"]
    # Writing and reading the replay as JSON gives both sides the same kinds of values.
    expected = json.loads(json.dumps(expected))
    try:
        saved_rows = to_rows(file, json.loads(path.read_text(encoding="utf-8")))
    except json.JSONDecodeError:
        return [f"{file}: this is not valid JSON"]
    except (AttributeError, KeyError, TypeError, ValueError):
        return [f"{file}: this does not have the shape in docs/WEB_DATA.md"]
    return compare_rows(file, saved_rows, to_rows(file, expected))


def to_rows(file: str, content) -> dict[str, dict]:
    """Give every decision, trade, balance and month a name that a person can look up."""
    if file.startswith("days/"):
        named = []
        for day, entry in content.items():
            named += [
                (f"{day} {row['currency']}", name_factors(row)) for row in entry["currencies"]
            ]
            rest = {key: value for key, value in entry.items() if key != "currencies"}
            named.append((f"{day} account", rest))
    elif file == "days.json":
        named = [(f"{day} in the list of days", {}) for day in content["dates"]]
    elif file == "trades.json":
        named = [(f"{row['currency']} trade opened {row['opened']}", row) for row in content]
    elif file == "equity.json":
        columns = zip(content["dates"], content["system"], content["drawdown"], strict=True)
        named = [
            (f"{day} chart", {"balance": balance, "drawdown": fall})
            for day, balance, fall in columns
        ]
    elif file == "months.json":
        named = [(f"{row['month']} month", row) for row in content]
    elif file == "stories.json":
        named = [(f"{row['id']} story", row) for row in content]
    else:
        named = [("Summary", content)]
    rows = {}
    for name, row in named:
        rows[f"{name} (repeated)" if name in rows else name] = row
    return rows


def name_factors(row: dict) -> dict:
    """Votes and readings are lists in a fixed order. Name them, so a difference reads well."""
    votes = {f"{name} vote": v for name, v in zip(FACTORS, row["votes"], strict=True)}
    readings = {f"{name} reading": v for name, v in zip(FACTORS, row["readings"], strict=True)}
    rest = {key: value for key, value in row.items() if key not in ("votes", "readings")}
    return {**rest, **votes, **readings}


def compare_rows(file: str, saved: dict[str, dict], expected: dict[str, dict]) -> list[str]:
    lines = []
    for name, row in expected.items():
        if name not in saved:
            lines.append(f"{name}: missing from {file}")
            continue
        found, right = flatten(saved[name]), flatten(row)
        # The summary holds other facts too. Everywhere else an unknown field is an extra.
        fields = right if file == "summary.json" else {**right, **found}
        lines += [
            f"{name} {field}: file says {found.get(field, 'nothing')}, "
            f"replay says {right.get(field, 'nothing')}"
            for field in fields
            if field not in found or field not in right or found[field] != right[field]
        ]
    lines += [f"{name}: in {file}, but not in the replay" for name in saved if name not in expected]
    return lines


def flatten(value: object, name: str = "") -> dict[str, object]:
    """{"bill": [3, 0]} becomes {"bill 1": 3, "bill 2": 0}, so one line names one value."""
    if isinstance(value, dict):
        parts = value.items()
    elif isinstance(value, list):
        parts = enumerate(value, 1)
    else:
        return {name: value}
    flat = {}
    for key, part in parts:
        flat |= flatten(part, f"{name} {str(key).replace('_', ' ')}".strip())
    return flat
