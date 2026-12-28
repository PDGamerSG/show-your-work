"""The past prices on the page, worked out again straight from the central bank's file."""

import csv
import json

import pytest

from showwork.export import WEB_DATA
from showwork.rules import ROOT
from showwork.types import CURRENCIES

PAGE = json.loads((WEB_DATA / "past_prices.json").read_text(encoding="utf-8"))


def test_every_price_is_the_central_banks():
    with (ROOT / "data/raw/ecb_eurofxref_hist.csv").open(encoding="utf-8") as file:
        rows = {row["Date"]: row for row in csv.DictReader(file)}
    wanted = sorted(day for day in rows if "2005-01-03" <= day <= "2026-12-24")
    assert PAGE["dates"] == wanted
    assert list(PAGE["prices"]) == list(CURRENCIES)
    for currency, prices in PAGE["prices"].items():
        assert len(prices) == len(wanted)
        for day, price in zip(wanted, prices, strict=True):
            dollars = float(rows[day]["USD"])
            if currency != "EUR":
                dollars /= float(rows[day][currency])
            assert price == pytest.approx(dollars, rel=6e-6), (day, currency)


def test_the_days_without_a_decision_are_the_ones_the_page_lacks():
    found = set()
    for period in ("development", "final"):
        for path in (WEB_DATA / period / "days").glob("*.json"):
            found |= set(json.loads(path.read_text(encoding="utf-8")))
    assert set(PAGE["dates"]) - found == set(PAGE["no_decision"])
