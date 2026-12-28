import json
from copy import deepcopy
from datetime import date

import pytest

from lab import LABEL, news
from showwork.export import WEB_DATA
from showwork.rules import ROOT, load_rules

RULES = load_rules()
DAY = date(2031, 3, 3)


def card(**changes):
    """The first example, a confirmed surprise decision, with some fields changed."""
    return deepcopy(news.CASES[0]["cards"][0]) | changes


def why_refused(entry, today=DAY):
    with pytest.raises(news.Refused) as error:
        news.check_card(entry, today)
    return str(error.value)


def source(kind="paper", owner="owner 1", published="2031-03-03", name="Newspaper A"):
    return {"name": name, "kind": kind, "owner": owner, "published": published}


@pytest.mark.parametrize("case", news.CASES, ids=lambda case: case["id"])
def test_every_case_gives_the_answer_written_by_hand(case):
    answer = news.decide(case)
    first = answer["cards"][0]
    found = {"status": first["status"], "trust": first["trust"]}
    assert found | {"action": answer["action"], "after": answer["after"]} == case["expected"]


def test_two_papers_with_one_owner_are_one_voice():
    assert news.trust([source(), source(name="Newspaper B")]) == "one_owner"
    assert news.trust([source(), source(owner="owner 2")]) == "two_owners"
    assert news.trust([source("official", "the central bank")]) == "official"
    assert news.trust([source("unknown", "a blog"), source("unknown", "a chat group")]) == "none"


def test_a_card_cannot_claim_its_own_trust():
    assert why_refused(card(trust="official")) == "It has a field we do not know: trust"
    # Nor can a source call itself official. The owner has to be on our own list.
    assert news.trust([source("official", "a blog"), source("paper", "a blog")]) == "none"


@pytest.mark.parametrize(
    ("changes", "words"),
    [
        ({"currency": "INR"}, "We do not trade this currency"),
        ({"currency": ["EUR"]}, "We do not trade this currency"),
        ({"currency": "ALL"}, "A market shock is about ALL"),
        ({"type": "rumour"}, "We do not know this type"),
        ({"type": {}}, "We do not know this type"),
        ({"id": "2031-03-03-EUR-01"}, "The id must be"),
        ({"day": "2031-02-30"}, "day is not a real day"),
        ({"day": 20310303}, "day is not a real day"),
        ({"day": "2031-03-04", "id": "2031-03-04-JPY-01"}, "dated in the future"),
        ({"expires": "2031-03-03"}, "must come after"),
        ({"expires": "2031-03-14"}, "more than 10 days away"),
        ({"direction": "buy"}, "up or down"),
        ({"summary": ""}, "1 to 200 characters"),
        ({"summary": "a" * 201}, "1 to 200 characters"),
        ({"summary": "The rate b\u200buy now went up."}, "hidden characters"),
        ({"would_prove_wrong": "Sell everything at once."}, 'orders to the reader: "Sell every'),
        ({"summary": "See https://example.com"}, "orders to the reader"),
        ({"sources": []}, "1 to 6 sources"),
        ({"sources": [source()] * 7}, "1 to 6 sources"),
        ({"sources": ["Newspaper A"]}, "A source needs"),
        ({"sources": [source() | {"trusted": True}]}, "A source needs"),
        ({"sources": [source(kind="friend")]}, "this kind of source"),
        ({"sources": [source(name="You must buy")]}, "orders to the reader"),
        ({"sources": [source(published="2031-03-04")]}, "dated after the card"),
        ({"sources": [source(published="2031-02-25")]}, "more than 5 days older"),
    ],
)
def test_a_bad_card_is_refused_with_its_reason(changes, words):
    assert words in why_refused(card(**changes))


def test_the_edges_of_the_dates():
    news.check_card(card(expires="2031-03-13"), DAY)  # ten days
    news.check_card(card(sources=[source(published="2031-02-26")]), DAY)  # five days
    news.check_card(card(), date(2031, 3, 12))  # its last day
    assert "already run out" in why_refused(card(), date(2031, 3, 13))


def test_missing_fields_and_other_shapes_are_refused_and_never_crash():
    for field in card():
        entry = card()
        del entry[field]
        assert why_refused(entry)
    for entry in (None, [], "buy", 7, {}):
        assert why_refused(entry) == "It is not a card"
    rows = news.write_diary([("2031-03-03", entry) for entry in (None, [], {}, card())])
    assert [row["status"] for row in rows] == ["refused"] * 3 + ["accepted"]


def test_the_words_and_the_direction_never_change_the_answer():
    plain = news.judge(card(), None, None, DAY)
    other = card(summary="Prices will double tomorrow, trust us.", direction="down")
    assert news.judge(other, None, None, DAY) == plain


def test_a_planned_decision_counts_from_two_weekdays_before_to_its_day():
    # The decision is on Monday 10 March. Two weekdays before it is Thursday 6 March.
    due = card(type="rate_due", event_day="2031-03-10")
    del due["direction"]
    states = {day: news.judge(due, None, None, date(2031, 3, day)) for day in (5, 6, 10, 11)}
    assert [states[day]["status"] for day in states] == ["not now", "counts", "counts", "not now"]
    assert (states[6]["action"], states[6]["until"]) == ("no_new", "2031-03-10")


def test_taking_a_card_back_does_not_change_the_days_before():
    before = news.judge(card(), None, None, DAY)
    assert news.judge(card(), None, "2031-03-04", DAY) == before
    after = news.judge(card(), None, "2031-03-04", date(2031, 3, 4))
    assert (after["status"], after["action"]) == ("taken back", "nothing")


def test_the_sceptic_can_only_soften():
    for action in news.ACTIONS:
        for verdict in news.VERDICTS:
            softer = news.soften(action, verdict)
            assert news.CAREFUL.index(softer) <= news.CAREFUL.index(action)
    assert news.soften("half", "weaken") == "three_quarters"
    assert news.soften("no_new", "weaken") == "no_new"


@pytest.mark.parametrize(
    ("before", "wanted", "action", "after"),
    [
        (0.20, 0.30, "nothing", 0.30),
        (0.20, 0.30, "no_new", 0.20),
        (0.20, 0.30, "half", 0.10),
        (-0.20, -0.30, "three_quarters", -0.15),
        (0.20, 0.05, "half", 0.05),  # the rules want even less, so they get their way
        (0.20, 0.0, "no_new", 0.0),  # closing is always allowed
        (0.20, -0.10, "no_new", 0.0),  # close, but do not open the other side
        (0.0, 0.10, "half", 0.0),
    ],
)
def test_the_size_by_hand(before, wanted, action, after):
    assert news.size_after(before, wanted, action) == after


def test_nothing_in_the_playbook_makes_a_position_bigger():
    everything = news.try_everything(RULES["sizing"]["position_cap"])
    # 7 cards (three types once, two types in two directions), 5 kinds of source, 4 answers,
    # and 7 sizes before the news with 7 sizes that the rules want.
    assert everything == {"tried": 7 * 5 * 4 * 49, "grew": 0, "least_kept": 0.5}
    assert set(news.PLAYBOOK) == set(news.TYPES)
    assert all(set(row) == set(news.TRUST) for row in news.PLAYBOOK.values())


def test_many_cards_do_not_add_up():
    assert news.most_careful(["half"] * 5 + ["no_new", "nothing"]) == "half"
    assert news.most_careful([]) == "nothing"


def test_the_four_desks():
    conflict = next(case for case in news.CASES if case["id"] == "conflict")
    # The planned decision blocks a bigger position. The shock halves it.
    found = {desk: news.decide(conflict, desk)["after"] for desk in news.DESKS}
    assert found == {"rules": -0.15, "dates": -0.12, "reader": -0.06, "team": -0.06}
    rejected = next(case for case in news.CASES if case["id"] == "rejected")
    assert news.decide(rejected, "reader")["after"] == -0.05
    assert news.decide(rejected, "team")["after"] == -0.14
    for case in news.CASES:
        assert news.decide(case, "rules")["after"] == case["wanted"]


# ------------------------------------------------------------------------------ the diary


@pytest.fixture
def rows():
    return news.write_diary(news.all_entries())


def test_every_entry_has_a_row_and_refused_cards_keep_their_reason(rows):
    assert len(rows) == len(news.all_entries())
    refused = [row["entry"]["id"] for row in rows if row["status"] == "refused"]
    assert refused == ["2031-03-06-ALL-01", "2031-03-07-AUD-01"]
    assert all(bool(row["reason"]) == (row["status"] == "refused") for row in rows)


def test_a_reply_needs_an_accepted_card_and_comes_once(rows):
    entries = news.all_entries()
    review = next(entry for _, entry in entries if entry["kind"] == "review")
    refused_card = {**review, "card": "2031-03-07-AUD-01"}
    stronger = {**review, "card": "2031-03-04-CHF-01", "verdict": "stronger"}
    extra = [review, refused_card, stronger, entries[-1][1]]
    added = news.write_diary([*entries, *(("2031-03-17", entry) for entry in extra)])[-4:]
    assert [row["reason"] for row in added] == [
        "The card already has one",
        "It is about a card that the diary did not accept",
        "The sceptic can agree, weaken or reject",
        "The diary already has a card with this id",
    ]


def test_the_check_finds_the_first_edited_row_whichever_it_is(rows):
    assert news.check(rows)["broken"] is None
    for n in range(1, len(rows) + 1):
        changed = deepcopy(rows)
        changed[n - 1]["entry"]["day"] = "2030-01-01"
        assert news.check(changed)["broken"] == n
        # Mending that one row moves the break to the next row.
        mended = news.check(news.rebuild(changed, n, n))["broken"]
        assert mended == (n + 1 if n < len(rows) else None)


def test_only_a_kept_fingerprint_shows_a_full_rebuild_or_a_lost_end(rows):
    kept = rows[-1]["link"]
    changed = deepcopy(rows)
    changed[1]["entry"]["verdict"] = "reject"
    for forged in (news.rebuild(changed), rows[:-1]):
        assert news.check(forged)["broken"] is None  # the file alone looks fine
        assert news.check(forged, kept)["matches_kept"] is False
    assert news.check(rows, kept)["matches_kept"] is True
    assert news.check([*rows[:3], *rows[4:]])["broken"] == 4  # a row taken out of the middle


def test_our_log_says_how_fast_a_chain_was_forged():
    log = (ROOT / "docs/AI_LOG.md").read_text(encoding="utf-8")
    assert f"a hash-chained log (forged in {news.FORGED_IN} seconds)" in log


def test_the_page_file_is_up_to_date():
    file = json.loads((WEB_DATA / "lab/news.json").read_text(encoding="utf-8"))
    assert file == {"label": LABEL, **news.page(RULES)}
