"""The receipt of the final test, for a visitor's browser to check.

A match shows that the files are the ones the receipt names. As `showwork.freeze` says,
it cannot prove when the test ran, or that nobody saw the data earlier.
"""

from __future__ import annotations

import gzip
import json
import math

from showwork.export import WEB_DATA
from showwork.rules import ROOT

# The run on GitHub's machine. Its log prints the same receipt.
RUN_URL = "https://github.com/PDGamerSG/show-your-work/actions/runs/52159333703"


def page(rules: dict) -> dict:
    """What receipt.json holds. It copies the fingerprints and never works out new ones."""
    receipt = json.loads((ROOT / "final_receipt.json").read_text(encoding="utf-8"))
    [run] = receipt["runs"]  # the page says the test ran once, so stop if it did not
    folder = WEB_DATA.relative_to(ROOT).as_posix() + "/"
    served = {name: sha for name, sha in run["outputs"].items() if name.startswith(folder)}
    contents = [(ROOT / name).read_bytes() for name in served]
    return {
        "run_url": RUN_URL,
        "started": run["started"],
        "finished": run["finished"],
        "commit": run["commit"],
        "system": run["system"],
        "bytes": sum(len(content) for content in contents),
        # The next whole megabyte, because each version of the zip library gives another size.
        "zipped_under_mb": math.ceil(sum(len(gzip.compress(c)) for c in contents) / 1e6),
        "files": [
            {"path": name.removeprefix(folder), "sha256": sha} for name, sha in served.items()
        ],
        "not_served": [name for name in run["outputs"] if name not in served],
    }
