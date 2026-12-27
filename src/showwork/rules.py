"""Loads rules.toml and gives it a fingerprint."""

from __future__ import annotations

import hashlib
import tomllib
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RULES_FILE = ROOT / "rules.toml"


def load_rules(path: Path = RULES_FILE) -> dict:
    return tomllib.loads(path.read_text(encoding="utf-8"))


def with_changes(rules: dict, **changes: object) -> dict:
    """Return a copy with dotted keys replaced: with_changes(r, **{"decision.enter_votes": 3})."""
    copy = deepcopy(rules)
    for dotted, value in changes.items():
        *parents, key = dotted.split(".")
        section = copy
        for parent in parents:
            section = section[parent]
        if key not in section:
            raise KeyError(f"rules.toml has no setting called {dotted}")
        section[key] = value
    return copy


def fingerprint(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()
