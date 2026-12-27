import json

import pytest

from showwork.rules import ROOT, fingerprint, load_rules, with_changes


def test_data_files_match_their_recorded_fingerprints():
    manifest = json.loads((ROOT / "data/manifest.json").read_text())
    assert len(manifest) == 5
    for name, entry in manifest.items():
        assert fingerprint(ROOT / "data/raw" / name) == entry["sha256"], name


def test_changing_a_copy_leaves_the_original_alone():
    rules = load_rules()
    changed = with_changes(rules, **{"decision.enter_votes": 3})
    assert (rules["decision"]["enter_votes"], changed["decision"]["enter_votes"]) == (2, 3)


def test_a_misspelt_setting_is_refused():
    with pytest.raises(KeyError, match="enter_vote"):
        with_changes(load_rules(), **{"decision.enter_vote": 3})
