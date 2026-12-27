import csv
import json
from datetime import date, timedelta

import numpy as np
import pytest

from showwork.data import (
    CPI,
    DEPOSIT,
    POLICY,
    POSITIONS,
    PRICES,
    _crowd_readings,
    _rows,
    bad_quote,
    load_market,
)
from showwork.factors import cast_votes
from showwork.rules import ROOT, fingerprint, load_rules, with_changes
from showwork.types import CURRENCIES

EUR = CURRENCIES.index("EUR")
JPY = CURRENCIES.index("JPY")
AUD = CURRENCIES.index("AUD")


@pytest.fixture(scope="module")
def market():
    return load_market(load_rules())


def test_only_warmup_and_development(market):
    assert market.dates[0] == date(1999, 1, 4)
    assert market.dates[-1] == date(2016, 12, 30)
    assert len(market.dates) == 4610
    assert list(market.dates) == sorted(set(market.dates))
    assert market.price.shape == (4610, 9)


def test_dollars_per_unit_against_the_ecb_file(market):
    day = date(2005, 1, 3)
    row = next(r for r in _rows(ROOT / "data/raw" / PRICES, "Date", day) if r["Date"] == str(day))
    assert (row["USD"], row["JPY"], row["AUD"]) == ("1.3507", "138.84", "1.7329")
    t = market.dates.index(date(2005, 1, 3))
    assert market.price[t, EUR] == 1.3507
    assert market.price[t, JPY] == 1.3507 / 138.84
    assert market.price[t, AUD] == 1.3507 / 1.7329


def test_yen_gaps_and_euro_deposit_rate(market):
    t = market.dates.index(date(2005, 1, 3))
    assert market.rate[t, EUR] == 1.0
    assert market.usd_rate[t] == 2.25
    assert market.rate[t, JPY] == 0.15
    assert market.rate_age[t, JPY] == 1
    t = market.dates.index(date(2016, 9, 21))
    assert market.rate[t, JPY] == 0.05
    assert market.rate_age[t, JPY] == 1
    assert market.rate[t + 1, JPY] == -0.1


def test_shutdown_delays_the_october_report_and_then_two_arrive_together(market):
    before = market.dates.index(date(2013, 10, 25))
    after = market.dates.index(date(2013, 10, 28))
    assert market.crowd[before, EUR] == (129862 - 64018) / 254464
    assert market.crowd_age[before, EUR] == 24
    assert market.crowd[after, EUR] == (128580 - 60304) / 255067
    assert market.crowd_age[after, EUR] == 0
    both = market.dates.index(date(2013, 11, 4))
    assert market.crowd[both, EUR] == (121327 - 60953) / 257199


@pytest.fixture
def sample(tmp_path):
    files = {
        PRICES: """Date,USD,JPY,GBP,CHF,AUD,NZD,CAD,SEK,NOK
2010-06-21,2,N/A,2,2,2,2,2,2,2
2010-06-01,2,100,2,2,2,2,2,2,2
2010-05-31,2,100,2,2,2,2,2,2,2
2010-05-28,2,100,2,2,2,2,2,2,2
2010-05-27,1,100,2,2,2,2,2,2,2
2010-05-26,1,100,2,2,2,2,2,2,2
2010-05-25,1,100,2,2,2,2,2,2,2
2010-05-24,1,100,2,2,2,2,2,2,2
""",
        POLICY: """date,USD,EUR,JPY,GBP,CHF,AUD,NZD,CAD,SEK,NOK
2010-05-21,2,99,0.5,3,3,3,3,3,3,3
2010-05-24,,99,1.25,3,3,3,3,3,3,3
2010-05-25,3,99,,3,3,3,3,3,3,3
2010-05-28,2,99,,3,3,3,3,3,3,3
2010-06-01,4,99,,3,3,3,3,3,3,3
""",
        DEPOSIT: """date,ecb_deposit_facility_rate
2010-05-21,1
2010-05-24,1.5
2010-05-28,2
""",
        CPI: """month,USD,EUR,JPY,GBP,CHF,AUD,NZD,CAD,SEK,NOK
2009-12,100,100,100,100,100,100,100,100,100,100
2010-01,,100,100,100,100,200,300,100,100,100
""",
        POSITIONS: "report_date,currency,open_interest,noncomm_long,noncomm_short,"
        """first_usable_ecb_fixing
2010-04-13,EUR,100,60,10,2010-04-20
2010-04-27,EUR,100,35,10,2010-05-04
2010-05-04,EUR,100,45,20,2010-05-11
2010-05-18,EUR,100,40,40,2010-05-25
2010-05-25,EUR,100,70,30,2010-06-01
""",
    }
    raw = tmp_path / "raw"
    raw.mkdir()
    for name, content in files.items():
        (raw / name).write_text(content)
    write_manifest(tmp_path)
    return tmp_path


def write_manifest(folder):
    entries = {p.name: {"sha256": fingerprint(p)} for p in (folder / "raw").iterdir()}
    (folder / "manifest.json").write_text(json.dumps(entries))


@pytest.mark.parametrize("name", [PRICES, POLICY, DEPOSIT, CPI, POSITIONS])
def test_rejects_a_changed_file(sample, name):
    (sample / "raw" / name).write_text("changed")
    with pytest.raises(ValueError, match=name):
        load_market(load_rules(), folder=sample)


def test_cutoffs_on_synthetic_dates_only(sample):
    rules = with_changes(
        load_rules(),
        **{"periods.development_end": date(2010, 5, 28), "periods.final_end": date(2010, 6, 1)},
    )
    assert load_market(rules, folder=sample).dates[-1] == date(2010, 5, 28)
    assert load_market(rules, final=True, folder=sample).dates[-1] == date(2010, 6, 1)


def test_keep_the_fixing_but_never_invent_a_quote(sample):
    market = load_market(load_rules(), folder=sample)
    assert market.dates[-1] == date(2010, 6, 21)
    assert np.isnan(market.price[-1, JPY])
    assert market.price[-1, EUR] == 2


def test_rates_wait_one_day_and_age_from_the_older_observation(sample):
    market = load_market(load_rules(), folder=sample)
    np.testing.assert_array_equal(market.rate[:3, JPY], [0.5, 1.25, 1.25])
    np.testing.assert_array_equal(market.usd_rate[:3], [2, 2, 3])
    np.testing.assert_array_equal(market.rate[:3, EUR], [1, 1.5, 1.5])
    np.testing.assert_array_equal(market.rate_age[:3, JPY], [3, 4, 2])
    assert market.rate_age[-1, JPY] == 28


def test_january_consumer_prices_first_count_on_may_31(sample):
    market = load_market(load_rules(), folder=sample)
    friday = market.dates.index(date(2010, 5, 28))
    monday = market.dates.index(date(2010, 5, 31))
    assert market.real_rate[friday, AUD] == 0
    # January's US cell was blank, so the denominator is still December's 100.
    assert market.real_rate[monday, AUD] == pytest.approx(np.log(2))
    assert market.real_rate[monday, CURRENCIES.index("NZD")] == pytest.approx(np.log(3))


def test_crowd_counts_reports_not_missing_weeks_and_includes_ties(sample):
    rules = with_changes(load_rules(), **{"crowd.history_weeks": 3, "crowd.leaving_weeks": 1})
    market = load_market(rules, folder=sample)
    assert np.isnan(market.crowd_history[0, EUR])
    assert market.crowd[1, EUR] == 0
    # The prior report was 0.25. Two of [0.50, 0.25, 0.25] are at or below it.
    assert market.crowd_history[1, EUR] == 2 / 3
    assert market.crowd_change[1, EUR] == -0.25
    assert market.crowd_age[4, EUR] == 3


def test_poisoning_all_unpublished_inputs_preserves_earlier_votes(sample):
    rules = with_changes(
        load_rules(),
        **{
            "trend.lookbacks": [1, 2, 3],
            "value.window": 3,
            "storm.short_window": 1,
            "storm.long_window": 3,
            "crowd.history_weeks": 2,
            "crowd.leaving_weeks": 1,
        },
    )
    original = load_market(rules, folder=sample)
    before = cast_votes(original, rules)
    stop = original.dates.index(date(2010, 5, 28)) + 1

    # The 28th's rates, January's CPI and an already measured position are still private.
    first_unseen = {
        PRICES: ("Date", "2010-05-31"),
        POLICY: ("date", "2010-05-28"),
        DEPOSIT: ("date", "2010-05-28"),
        CPI: ("month", "2010-01"),
        POSITIONS: ("first_usable_ecb_fixing", "2010-06-01"),
    }
    for name, (key, cutoff) in first_unseen.items():
        path = sample / "raw" / name
        with path.open() as file:
            rows = list(csv.DictReader(file))
        for row in rows:
            if row[key] >= cutoff:
                for i, column in enumerate(row):
                    if column not in (key, "report_date", "currency"):
                        row[column] = str(10 ** (i + 3))
        with path.open("w", newline="") as file:
            writer = csv.DictWriter(file, fieldnames=rows[0])
            writer.writeheader()
            writer.writerows(rows)
    write_manifest(sample)

    poisoned = load_market(rules, folder=sample)
    after = cast_votes(poisoned, rules)
    for field in ("price", "rate", "usd_rate", "real_rate", "crowd"):
        old, new = getattr(original, field), getattr(poisoned, field)
        np.testing.assert_array_equal(old[:stop], new[:stop])
        assert not np.array_equal(old[stop:], new[stop:], equal_nan=True)
    np.testing.assert_array_equal(before.vote[:stop], after.vote[:stop])
    np.testing.assert_array_equal(before.reading[:stop], after.reading[:stop])
    assert np.any(before.vote[stop:] != after.vote[stop:])


@pytest.mark.parametrize("missing_weeks, known", [(1, True), (2, False)])
def test_crowd_history_must_be_nearly_unbroken(missing_weeks, known):
    start = date(2010, 1, 5)
    weeks = [0, 1, 2 + missing_weeks, 3 + missing_weeks]
    reports = [(start + timedelta(weeks=w),) * 2 + (w / 10,) for w in weeks]
    _, (_, rank, _) = _crowd_readings(reports, history=4, leaving=0)[-1]
    assert np.isfinite(rank) == known


@pytest.mark.parametrize(
    "quotes, jump, found",
    [
        ([1.25, 1.25, 0.80, 1.26], 0.08, 2),  # upside down for a day
        ([1.25, 0.80, 0.80, 0.81], 0.08, 1),  # upside down from here on
        ([1.25, 0.80], 0.08, 1),  # upside down on the last day of the file
        ([1.06, 0.943, 1.06], 0.08, 1),  # close to 1.00, but back the next day
        ([130, 13, 131], 0.08, 1),  # decimal point in the wrong place
        ([9.5, 130, 9.5], 0.10, 1),  # another currency's column
        ([0.0077, 131, 130], 0.08, 1),  # the first quote was the bad one
        ([130] * 5, 0.08, None),
    ],
)
def test_impossible_quotes_are_found(quotes, jump, found):
    assert bad_quote(quotes, jump) == found


@pytest.mark.parametrize(
    "quotes, jump",
    [
        # The real fixings around two shocks, against half of the franc's and pound's jump,
        # so that the day does count as a large move and only the second test can save it.
        ([1.2010, 1.2010, 1.0280, 1.0128, 1.0120], 0.085),
        ([0.76793, 0.76595, 0.80750, 0.83400, 0.82720], 0.04),
        ([1.10, 0.70, 0.71], 0.08),  # a collapse that stays
        ([10.0, 11.5, 10.6], 0.10),  # a shock that is more than half undone the next day
        ([1.04, 0.955, 0.95], 0.08),  # a real 8% fall that lands on 1 / 1.04 by chance
        ([1.25, 1.80], 0.08),  # a large move on the last day: no proof, so no alarm
        ([1.25], 0.08),
        ([], 0.08),
    ],
)
def test_real_shocks_are_left_alone(quotes, jump):
    assert bad_quote(quotes, jump) is None


def test_random_shocks_that_stay_or_half_return_never_raise_an_alarm():
    rng = np.random.default_rng(4)
    for start, jump in [(1.02, 0.08), (1.25, 0.08), (0.95, 0.17), (130.0, 0.08), (10.0, 0.10)]:
        for _ in range(2000):
            shock = rng.choice([-1, 1]) * rng.uniform(jump, 1.5 * jump)
            returned = rng.uniform(0, 0.6)
            after = start * np.exp([shock, shock * (1 - returned)])
            assert bad_quote([start, *after], jump) is None


def change_quote(folder, day, column, change):
    path = folder / "raw" / PRICES
    with path.open() as file:
        rows = list(csv.DictReader(file))
    for row in rows:
        if row["Date"] == day:
            row[column] = str(change(float(row[column])))
    with path.open("w", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    write_manifest(folder)


@pytest.mark.parametrize("column", ["USD", "JPY", "NOK"])
def test_the_loader_stops_on_one_upside_down_quote(sample, column):
    change_quote(sample, "2010-06-01", column, lambda quote: 1 / quote)
    with pytest.raises(ValueError, match=f"The {column} quote on 2010-06-01 looks wrong"):
        load_market(load_rules(), folder=sample)


def test_the_loader_compares_across_a_missing_quote(sample):
    change_quote(sample, "2010-05-27", "JPY", lambda quote: "N/A")
    change_quote(sample, "2010-05-26", "JPY", lambda quote: 1 / quote)
    with pytest.raises(ValueError, match="The JPY quote on 2010-05-26"):
        load_market(load_rules(), folder=sample)
