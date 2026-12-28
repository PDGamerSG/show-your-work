import json
from hashlib import sha256
from importlib.metadata import PackageNotFoundError

import pytest

from lab import doctor


def no_package(name):
    raise PackageNotFoundError(name)


def test_versions_are_read_as_numbers():
    assert doctor.python_version((3, 11, 0)) == "Python 3.11.0"
    with pytest.raises(doctor.Fix, match="3.9.18.*Install Python 3.11"):
        doctor.python_version((3, 9, 18))
    assert doctor.packages(lambda name: "10.1.0") == "numpy 10.1.0"
    with pytest.raises(doctor.Fix, match="too old"):
        doctor.packages(lambda name: "1.26.4")
    with pytest.raises(doctor.Fix, match="uv sync"):
        doctor.packages(no_package)
    assert doctor.node(lambda: "22.1.0") == "Node 22.1.0"
    with pytest.raises(doctor.Fix, match="needs Node 22"):
        doctor.node(lambda: "9.0.0")
    with pytest.raises(doctor.Fix, match="Node is missing"):
        doctor.node(lambda: None)


def test_a_changed_data_file_is_named(tmp_path):
    raw = tmp_path / "data/raw"
    raw.mkdir(parents=True)
    with pytest.raises(doctor.Fix, match="missing or broken"):
        doctor.raw_data(tmp_path)
    (raw / "prices.csv").write_bytes(b"1")
    manifest = {"prices.csv": {"sha256": sha256(b"1").hexdigest()}}
    (tmp_path / "data/manifest.json").write_text(json.dumps(manifest))
    assert doctor.raw_data(tmp_path) == "1 files match data/manifest.json"
    (raw / "prices.csv").write_bytes(b"2")
    with pytest.raises(doctor.Fix, match="prices.csv"):
        doctor.raw_data(tmp_path)
    with pytest.raises(doctor.Fix, match="Missing freeze.json"):
        doctor.frozen(tmp_path)


def test_the_receipt_and_the_page_files_must_be_there(tmp_path):
    with pytest.raises(doctor.Fix, match="missing or broken"):
        doctor.receipt(tmp_path)
    run = {"finished": None, "outputs": {}}
    path = tmp_path / "final_receipt.json"
    path.write_text(json.dumps({"runs": [run]}))
    with pytest.raises(doctor.Fix, match="No final test"):
        doctor.receipt(tmp_path)
    run = {"finished": "2026-12-27T19:26:50", "outputs": {"web/public/data/final/a.json": "x"}}
    path.write_text(json.dumps({"runs": [run]}))
    assert doctor.receipt(tmp_path) == "The final test finished on 2026-12-27"
    names = ["index.json", "final/a.json", *(f"lab/{name}.json" for name in doctor.TESTS)]
    for name in names:
        with pytest.raises(doctor.Fix, match=name):
            doctor.page_files(tmp_path)
        file = tmp_path / "web/public/data" / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text("{}")
    assert doctor.page_files(tmp_path) == f"{len(names)} files are there"


def test_one_failure_does_not_hide_the_others(monkeypatch, capsys):
    def broken():
        raise OSError("disk")

    def fix():
        raise doctor.Fix("Do this.")

    checks = (("One", broken), ("Two", fix), ("Three", lambda: "Fine"))
    rows = doctor.look(checks)
    assert [good for _, good, _ in rows] == [False, False, True]
    monkeypatch.setattr(doctor, "look", lambda: rows)
    assert doctor.main() == 1
    text = capsys.readouterr().out
    assert "FIX  Two    Do this." in text
    assert "2 of 3 need attention." in text
    monkeypatch.setattr(doctor, "look", lambda: rows[2:])
    assert doctor.main() == 0
    assert "TradeMaster is ready." in capsys.readouterr().out


def test_the_frozen_files_and_the_data_of_this_copy():
    assert "same as when they were frozen" in doctor.frozen()
    assert "match data/manifest.json" in doctor.raw_data()
    assert "2026-12-2" in doctor.receipt()
