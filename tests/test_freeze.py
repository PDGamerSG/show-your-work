import json
import subprocess
from datetime import datetime
from pathlib import Path

import pytest

from showwork.freeze import FrozenFilesChanged, NotFrozen, check, freeze, record_final

# SHA-256 of the three bytes "abc".
ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"


def git(root, *args):
    return subprocess.run(
        ["git", *args], cwd=root, capture_output=True, check=True, text=True
    ).stdout.strip()


@pytest.fixture
def project(tmp_path):
    git(tmp_path, "init", "-q")
    (tmp_path / "src/showwork").mkdir(parents=True)
    (tmp_path / "data/raw").mkdir(parents=True)
    for name in ("rules.toml", "src/showwork/a.py", "src/showwork/b.py", "data/raw/a.csv"):
        (tmp_path / name).write_bytes(b"abc")
    (tmp_path / "data/manifest.json").write_text(json.dumps({"a.csv": {"sha256": ABC}}))
    git(tmp_path, "add", ".")
    git(
        tmp_path,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "commit",
        "-qm",
        "Test inputs",
    )
    return tmp_path


def test_requires_a_valid_freeze(project):
    with pytest.raises(NotFrozen, match="freeze.json"):
        check(project)
    for broken in ("{", "{}", "null"):
        (project / "freeze.json").write_text(broken)
        with pytest.raises(NotFrozen, match="freeze.json"):
            check(project)


@pytest.mark.parametrize("change", ["untracked", "modified", "staged"])
def test_refuse_dirty_tree(project, change):
    name = "other.txt" if change == "untracked" else "rules.toml"
    (project / name).write_text("edited")
    if change == "staged":
        git(project, "add", name)
    with pytest.raises(RuntimeError, match=name):
        freeze(project)
    assert not (project / "freeze.json").exists()


def test_freeze_records_inputs_commit_and_time(project):
    record = freeze(project)
    assert record == json.loads((project / "freeze.json").read_text()) == check(project)
    assert record["commit"] == git(project, "rev-parse", "HEAD")
    assert datetime.fromisoformat(record["time"]).utcoffset().total_seconds() == 0
    assert set(record["files"]) == {
        "rules.toml",
        "data/manifest.json",
        "src/showwork/a.py",
        "src/showwork/b.py",
    }
    assert record["files"]["rules.toml"] == ABC


def test_names_all_added_removed_and_edited_inputs(project):
    freeze(project)
    (project / "src/showwork/a.py").unlink()
    (project / "src/showwork/new.py").write_text("")
    (project / "src/showwork/b.py").write_text("edit")
    (project / "rules.toml").unlink()
    (project / "data/manifest.json").write_text("{}")
    with pytest.raises(FrozenFilesChanged) as error:
        check(project)
    for name in ["a.py", "new.py", "b.py", "rules.toml", "data/manifest.json"]:
        assert name in str(error.value)


def test_raw_file_must_still_match_manifest(project):
    freeze(project)
    (project / "data/raw/a.csv").write_text("edited")
    with pytest.raises(FrozenFilesChanged, match="data/raw/a.csv"):
        check(project)


def test_repeat_run_keeps_original_hashes_and_all_reasons(project):
    frozen = freeze(project)
    output = project / "report.txt"
    output.write_bytes(b"abc")
    path = project / "final_receipt.json"
    first = record_final(project, [output])
    assert first["runs"][0]["outputs"] == {"report.txt": ABC}
    assert first["runs"][0]["commit"] == frozen["commit"]
    output.write_text("corrected")
    with pytest.raises(FileExistsError, match="reason"):
        record_final(project, [output])
    with pytest.raises(FileExistsError, match="reason"):
        record_final(project, [output], reason="  ")
    with pytest.raises(FileNotFoundError, match="missing"):
        record_final(project, [Path("missing")], reason="This one should fail")
    assert json.loads(path.read_text()) == first

    record_final(project, [Path("report.txt")], reason="Fixed a rounding bug")
    record_final(project, [output], reason="Corrected the title")
    runs = json.loads(path.read_text())["runs"]
    assert runs[0] == first["runs"][0]
    assert runs[1]["outputs"] != runs[0]["outputs"]
    assert [r["reason"] for r in runs] == ["", "Fixed a rounding bug", "Corrected the title"]


def test_receipt_requires_a_valid_freeze_and_outputs(project):
    with pytest.raises(NotFrozen):
        record_final(project, [])
    freeze(project)
    with pytest.raises(ValueError, match="output"):
        record_final(project, [])
    (project / "rules.toml").write_text("changed")
    with pytest.raises(FrozenFilesChanged, match="rules.toml"):
        record_final(project, [Path("rules.toml")])
    assert not (project / "final_receipt.json").exists()
