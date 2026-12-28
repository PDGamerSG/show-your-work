import json

import pytest

from afterwards import LABEL, receipt
from showwork.export import WEB_DATA
from showwork.rules import ROOT, fingerprint, load_rules

RUN = json.loads((ROOT / "final_receipt.json").read_text(encoding="utf-8"))["runs"][0]


@pytest.fixture(scope="module")
def page():
    return receipt.page(load_rules())


def test_the_saved_file_is_fresh(page):
    saved = json.loads((WEB_DATA / "receipt.json").read_text(encoding="utf-8"))
    assert saved == {"label": LABEL, **page}


def test_every_entry_is_the_one_in_the_final_receipt(page):
    copied = {f"web/public/data/{file['path']}": file["sha256"] for file in page["files"]}
    assert page["not_served"] == ["reports/final.md"]
    assert copied == {k: v for k, v in RUN["outputs"].items() if k != "reports/final.md"}
    for key in ("started", "finished", "commit", "system"):
        assert page[key] == RUN[key]


def test_every_listed_file_is_there_and_has_not_changed(page):
    assert len(page["files"]) == 21
    for file in page["files"]:
        assert fingerprint(WEB_DATA / file["path"]) == file["sha256"], file["path"]
    assert page["bytes"] == sum((WEB_DATA / f["path"]).stat().st_size for f in page["files"])


def test_a_second_run_stops_the_command(monkeypatch, tmp_path):
    """The page says that the test ran once."""
    (tmp_path / "final_receipt.json").write_text(json.dumps({"runs": [RUN, RUN]}))
    monkeypatch.setattr(receipt, "ROOT", tmp_path)
    with pytest.raises(ValueError):
        receipt.page({})
