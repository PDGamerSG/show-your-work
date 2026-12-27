"""Record the inputs before the final test and keep a history of its outputs.

These local files catch accidental edits and repeat runs. Anyone who can edit
them can also replace them. They cannot prove when the test ran or that nobody
saw the data earlier.
"""

import json
import platform
import subprocess
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from .rules import fingerprint


class NotFrozen(RuntimeError):
    """There is no usable freeze file."""


class FrozenFilesChanged(RuntimeError):
    """At least one input no longer matches the freeze."""


def _git(root, *args):
    return subprocess.run(
        ["git", *args], cwd=root, check=True, capture_output=True, text=True
    ).stdout.strip()


def _write(path, record):
    # A failed write must leave the previous receipt intact.
    with TemporaryDirectory(dir=path.parent) as folder:
        temporary = Path(folder) / path.name
        text = json.dumps(record, indent=2, sort_keys=True)
        temporary.write_text(text + "\n", encoding="utf-8")
        temporary.replace(path)


def _inputs(root):
    names = ("rules.toml", "data/manifest.json", "docs/PREREGISTRATION.md", "uv.lock")
    paths = [root / name for name in names]
    paths.extend(sorted((root / "src/showwork").glob("*.py")))
    return {p.relative_to(root).as_posix(): fingerprint(p) for p in paths if p.is_file()}


def _check_data(root):
    manifest = json.loads((root / "data/manifest.json").read_text(encoding="utf-8"))
    changed = []
    for name, entry in manifest.items():
        path = root / "data/raw" / name
        if not path.is_file() or fingerprint(path) != entry["sha256"]:
            changed.append(str(path.relative_to(root)))
    if changed:
        raise FrozenFilesChanged("Files differ from the data manifest: " + ", ".join(changed))


def freeze(root: Path) -> dict:
    """Save the current commit and input hashes from a clean working tree."""
    status = _git(root, "status", "--porcelain", "--untracked-files=all")
    if status:
        raise RuntimeError(f"Commit or remove uncommitted changes before freezing:\n{status}")
    files = _inputs(root)
    for name in ("rules.toml", "data/manifest.json"):
        if name not in files:
            raise FileNotFoundError(f"Cannot freeze without {name}")
    if not any(name.startswith("src/showwork/") for name in files):
        raise FileNotFoundError("Cannot freeze without src/showwork/*.py")
    _check_data(root)
    record = {
        "commit": _git(root, "rev-parse", "HEAD"),
        "time": datetime.now(UTC).isoformat(),
        "files": files,
    }
    _write(root / "freeze.json", record)
    return record


def check(root: Path) -> dict:
    """Check frozen inputs. Committing freeze.json itself may have moved HEAD."""
    path = root / "freeze.json"
    if not path.is_file():
        raise NotFrozen("Missing freeze.json. Freeze the inputs before the final test.")
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
        expected = record["files"]
        if not isinstance(expected, dict) or not record["commit"] or not record["time"]:
            raise NotFrozen("Incomplete freeze.json")
    except (json.JSONDecodeError, KeyError, TypeError) as error:
        raise NotFrozen("Invalid freeze.json") from error
    actual = _inputs(root)
    changed = sorted(k for k in expected.keys() | actual.keys() if expected.get(k) != actual.get(k))
    if changed:
        raise FrozenFilesChanged("Files changed since the freeze: " + ", ".join(changed))
    _check_data(root)
    return record


def _read_receipt(root):
    path = root / "final_receipt.json"
    if not path.exists():
        return {"runs": []}
    receipt = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(receipt, dict) or not isinstance(receipt.get("runs"), list):
        raise ValueError("Invalid final_receipt.json. Cannot add a run.")
    return receipt


def start_final(root: Path, *, reason: str = "") -> dict:
    """Note the run before any final data is read, so a stopped run still leaves a mark."""
    frozen = check(root)
    receipt = _read_receipt(root)
    if receipt["runs"] and not reason.strip():
        raise FileExistsError(
            "The final test has already been started. Give a written reason to run it again."
        )
    receipt["runs"].append(
        {
            "started": datetime.now(UTC).isoformat(),
            "finished": None,
            "commit": frozen["commit"],
            "freeze_sha256": fingerprint(root / "freeze.json"),
            "python": platform.python_version(),
            "system": platform.system(),
            "reason": reason.strip(),
            "outputs": {},
        }
    )
    _write(root / "final_receipt.json", receipt)
    return receipt


def finish_final(root: Path, outputs: Iterable[Path]) -> dict:
    """Add the time and the fingerprints of everything the run wrote."""
    receipt = _read_receipt(root)
    if not receipt["runs"] or receipt["runs"][-1]["finished"]:
        raise ValueError("No final run is waiting to be finished.")
    hashes = {}
    for output in outputs:
        file = (root / output).resolve()
        hashes[file.relative_to(root.resolve()).as_posix()] = fingerprint(file)
    if not hashes:
        raise ValueError("List at least one output file for the final receipt.")
    receipt["runs"][-1] |= {"finished": datetime.now(UTC).isoformat(), "outputs": hashes}
    _write(root / "final_receipt.json", receipt)
    return receipt


def final_is_done(root: Path) -> bool:
    return any(run["finished"] for run in _read_receipt(root)["runs"])
