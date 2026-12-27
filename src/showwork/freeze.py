"""Record the inputs before the final test and keep a history of its outputs.

These local files catch accidental edits and repeat runs. Anyone who can edit
them can also replace them. They cannot prove when the test ran or that nobody
saw the data earlier.
"""

import fcntl
import json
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
    paths = [root / "rules.toml", root / "data/manifest.json"]
    paths.extend(sorted((root / "src/showwork").glob("*.py")))
    return {str(p.relative_to(root)): fingerprint(p) for p in paths if p.is_file()}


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


def record_final(root: Path, outputs: Iterable[Path], *, reason: str = "") -> dict:
    """Append a run to final_receipt.json. Keep the old hashes and every reason."""
    frozen = check(root)
    path = root / "final_receipt.json"
    # Lock a stable file while reading and replacing the receipt.
    with (root / "freeze.json").open("rb") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        receipt = {"runs": []}
        if path.exists():
            if not reason.strip():
                raise FileExistsError("final_receipt.json exists. Give a written reason to rerun.")
            receipt = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(receipt, dict) or not isinstance(receipt.get("runs"), list):
                raise ValueError("Invalid final_receipt.json. Cannot append the run.")
        hashes = {}
        for output in outputs:
            file = (root / output).resolve()
            name = str(file.relative_to(root.resolve()))
            hashes[name] = fingerprint(file)
        if not hashes:
            raise ValueError("List at least one output file for the final receipt.")
        receipt["runs"].append(
            {
                "time": datetime.now(UTC).isoformat(),
                "commit": frozen["commit"],
                "freeze_sha256": fingerprint(root / "freeze.json"),
                "outputs": hashes,
                "reason": reason.strip(),
            }
        )
        _write(path, receipt)
        return receipt
