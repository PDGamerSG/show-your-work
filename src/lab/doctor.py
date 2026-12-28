"""Is this copy of TradeMaster ready to run? One plain line for each thing, and what to do.

It reads files and asks for two version numbers. It uses no network and changes nothing.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from collections.abc import Callable
from importlib import metadata
from pathlib import Path

from lab.cli import TESTS
from showwork.freeze import FrozenFilesChanged, NotFrozen, check
from showwork.rules import ROOT, fingerprint

PYTHON = (3, 11)  # pyproject.toml
NUMPY = 2  # pyproject.toml
NODE = 22  # README.md


class Fix(Exception):
    """Something is missing. The message says what to do."""


def python_version(version: tuple[int, ...] = sys.version_info[:3]) -> str:
    name = ".".join(map(str, version))
    if version[:2] < PYTHON:
        raise Fix(f"This is Python {name}. Install Python {PYTHON[0]}.{PYTHON[1]} or newer.")
    return f"Python {name}"


def packages(installed: Callable[[str], str] = metadata.version) -> str:
    try:
        version = installed("numpy")
    except metadata.PackageNotFoundError:
        raise Fix('numpy is missing. Run "uv sync".') from None
    if int(version.split(".")[0]) < NUMPY:
        raise Fix(f'numpy {version} is too old. Run "uv sync".')
    return f"numpy {version}"


def frozen(root: Path = ROOT) -> str:
    try:
        record = check(root)
    except (NotFrozen, FrozenFilesChanged) as error:
        raise Fix(f'{error} Run "git status" to see what changed, and put it back.') from None
    return f"{len(record['files'])} files are the same as when they were frozen"


def raw_data(root: Path = ROOT) -> str:
    try:
        manifest = json.loads((root / "data/manifest.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise Fix("data/manifest.json is missing or broken. Get it from the repository.") from None
    wrong = [
        name
        for name, entry in manifest.items()
        if not (root / "data/raw" / name).is_file()
        or fingerprint(root / "data/raw" / name) != entry["sha256"]
    ]
    if wrong:
        raise Fix(f"Missing or changed in data/raw: {', '.join(wrong)}. Get them again.")
    return f"{len(manifest)} files match data/manifest.json"


def _runs(root: Path) -> list[dict]:
    try:
        runs = json.loads((root / "final_receipt.json").read_text(encoding="utf-8"))["runs"]
    except (OSError, ValueError, KeyError, TypeError):
        raise Fix("final_receipt.json is missing or broken. Get it from the repository.") from None
    return [run for run in runs if run.get("finished")]


def receipt(root: Path = ROOT) -> str:
    runs = _runs(root)
    if not runs:
        raise Fix("No final test has finished, so there is no final result to show.")
    return f"The final test finished on {runs[-1]['finished'][:10]}"


def page_files(root: Path = ROOT) -> str:
    folder = "web/public/data"
    listed = {
        name for run in _runs(root)[-1:] for name in run["outputs"] if name.startswith(folder)
    }
    results = [name for name in (f"{folder}/index.json", *sorted(listed))]
    lab = [f"{folder}/lab/{name}.json" for name in TESTS]
    gone = [name for name in results if not (root / name).is_file()]
    if gone:
        raise Fix(f"{len(gone)} missing, first {gone[0]}. Get them from the repository.")
    if gone := [name for name in lab if not (root / name).is_file()]:
        raise Fix(f'{len(gone)} missing, first {gone[0]}. Run "uv run lab".')
    return f"{len(results) + len(lab)} files are there"


def _node_version() -> str | None:
    node = shutil.which("node")
    if node is None:
        return None
    done = subprocess.run([node, "--version"], capture_output=True, text=True, timeout=10)
    return done.stdout.strip().removeprefix("v") or None


def node(version: Callable[[], str | None] = _node_version) -> str:
    found = version()
    if found is None:
        raise Fix(
            f"Node is missing. Install Node {NODE} to see the page. The tests run without it."
        )
    if int(found.split(".")[0]) < NODE:
        raise Fix(f"This is Node {found}. The page needs Node {NODE} or newer.")
    return f"Node {found}"


CHECKS: tuple[tuple[str, Callable[[], str]], ...] = (
    ("Python", python_version),
    ("Packages", packages),
    ("Rules and engine", frozen),
    ("Market data", raw_data),
    ("Final receipt", receipt),
    ("Page files", page_files),
    ("Node", node),
)


def look(checks: tuple[tuple[str, Callable[[], str]], ...] = CHECKS) -> list[tuple[str, bool, str]]:
    """Run every check, even after one fails, so that one visit shows everything."""
    rows = []
    for name, run in checks:
        try:
            rows.append((name, True, run()))
        except Fix as fix:
            rows.append((name, False, str(fix)))
        except Exception as error:  # the doctor must finish its round
            rows.append((name, False, f"This could not be checked: {error}"))
    return rows


def main() -> int:
    rows = look()
    width = max(len(name) for name, _, _ in rows)
    for name, good, text in rows:
        print(f"{'OK ' if good else 'FIX'}  {name:<{width}}  {text}")
    wrong = sum(not good for _, good, _ in rows)
    print("TradeMaster is ready." if not wrong else f"{wrong} of {len(rows)} need attention.")
    return 1 if wrong else 0
