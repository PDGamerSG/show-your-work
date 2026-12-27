"""Read the frozen files and line up each observation with its first usable fixing."""

import csv
import json
from bisect import bisect_left, bisect_right
from calendar import monthrange
from datetime import date, timedelta
from pathlib import Path

import numpy as np

from showwork.freeze import check as check_freeze
from showwork.rules import ROOT, fingerprint
from showwork.types import CURRENCIES, Market

PRICES = "ecb_eurofxref_hist.csv"
POLICY = "bis_policy_rates_daily_g10.csv"
DEPOSIT = "ecb_deposit_facility_daily.csv"
CPI = "bis_cpi_monthly_g10.csv"
POSITIONS = "cftc_cot_fx_futures_weekly.csv"
ALL_CODES = ("USD", *CURRENCIES)
QUOTED = ("USD", *CURRENCIES[1:])  # the euro has no column, because prices are for one euro


def _verify(folder):
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    for name in (PRICES, POLICY, DEPOSIT, CPI, POSITIONS):
        if name not in manifest or "sha256" not in manifest[name]:
            raise ValueError(f"No SHA-256 recorded for {name}")
        if fingerprint(folder / "raw" / name) != manifest[name]["sha256"]:
            raise ValueError(f"SHA-256 does not match manifest.json for {name}")


def _rows(path, key, end):
    cutoff = end.isoformat()
    with path.open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            if row[key] and row[key] <= cutoff:
                yield row


def _quote(row, code):
    if row[code] in ("", "N/A"):
        return np.nan
    value = float(row[code])
    if not np.isfinite(value) or value <= 0:
        raise ValueError(f"Invalid {code} quote on {row['Date']}")
    return value


def _apart(a, b):
    """How far apart two prices are, as a share. The same number whichever comes first."""
    return max(a / b, b / a) - 1


def bad_quote(quotes: list[float], jump: float) -> int | None:
    """Find a quote that cannot be a real price, or None if there is none.

    A large move alone proves nothing: real shocks happen, and the price then stays near
    its new level. So a quote is bad only if it moved more than `jump` and either
    - the next quote is back about where the price was before, or
    - it is upside down: about 1 divided by the quote before it. This needs a move of twice
      the jump, because near 1.00 a real fall can land on the upside-down price by chance.
    "About" is a quarter of the jump.
    """
    about = jump / 4
    for i in range(1, len(quotes)):
        before, quote, after = quotes[i - 1], quotes[i], quotes[i + 1 : i + 2]
        move = _apart(before, quote)
        if move <= jump:
            continue
        came_back = bool(after) and _apart(before, after[0]) <= about
        upside_down = move > 2 * jump and _apart(1 / before, quote) <= about
        if came_back or upside_down:
            return i
    return None


def _check_quotes(dates, quotes, stress_gap):
    """Stop on an impossible quote. The file counts units for one euro, in every column.

    Nothing is corrected or skipped, so this can end a run but never change a trade.
    """
    for j, code in enumerate(QUOTED):
        known = [(day, row[j]) for day, row in zip(dates, quotes, strict=True) if row[j] > 0]
        # The dollar column is the price of the euro, so it uses the euro's stress jump.
        i = bad_quote([quote for _, quote in known], stress_gap["EUR" if code == "USD" else code])
        if i is not None:
            day, quote = known[i]
            raise ValueError(
                f"The {code} quote on {day} looks wrong: {quote:g} after {known[i - 1][1]:g}. "
                "Compare it with the ECB's website before going on."
            )


def _prices(raw, start, end, stress_gap):
    quotes = {}
    for row in _rows(raw / PRICES, "Date", end):
        day = date.fromisoformat(row["Date"])
        if day < start:
            continue
        if day in quotes:
            raise ValueError(f"Duplicate fixing on {day}")
        quotes[day] = [_quote(row, code) for code in QUOTED]
    if not quotes:
        raise ValueError(f"No ECB fixings between {start} and {end}")
    dates = tuple(sorted(quotes))
    rows = [quotes[day] for day in dates]
    _check_quotes(dates, rows, stress_gap)
    # Keep the fixing. A missing dollar quote makes every cross unavailable.
    return dates, np.array([[usd, *(usd / other for other in others)] for usd, *others in rows])


def _latest(dates, observations, *, strict=False):
    """For each fixing, find the last usable observation and its age in calendar days."""
    days = [day for day, _ in observations]
    if days != sorted(days):
        raise ValueError("Observations must be in date order")
    search = bisect_left if strict else bisect_right
    for t, fixing in enumerate(dates):
        i = search(days, fixing) - 1
        if i >= 0:
            day, value = observations[i]
            yield t, value, (fixing - day).days


def _panel(dates, series, *, strict=False):
    values = np.full((len(dates), len(ALL_CODES)), np.nan)
    ages = np.full_like(values, np.nan)
    for j, code in enumerate(ALL_CODES):
        for t, value, age in _latest(dates, series[code], strict=strict):
            values[t, j] = value
            ages[t, j] = age
    return values, ages


def _yen_without_target(day):
    first = date(2001, 3, 19) <= day <= date(2006, 3, 8)
    second = date(2013, 4, 4) <= day <= date(2016, 9, 20)
    return first or second


def _rates(raw, dates):
    series = {c: [] for c in ALL_CODES}
    for row in _rows(raw / POLICY, "date", dates[-1]):
        day = date.fromisoformat(row["date"])
        for code in ALL_CODES:
            if code == "EUR":
                continue
            if row[code]:
                series[code].append((day, float(row[code])))
            elif code == "JPY" and series[code] and _yen_without_target(day):
                series[code].append((day, series[code][-1][1]))

    for row in _rows(raw / DEPOSIT, "date", dates[-1]):
        if row["ecb_deposit_facility_rate"]:
            series["EUR"].append(
                (date.fromisoformat(row["date"]), float(row["ecb_deposit_facility_rate"]))
            )

    rates, ages = _panel(dates, series, strict=True)
    return rates[:, 1:], rates[:, 0], np.maximum(ages[:, 1:], ages[:, :1])


def _month_end(month, lag):
    year, number = map(int, month.split("-"))
    year, index = divmod(year * 12 + number - 1 + lag, 12)
    return date(year, index + 1, monthrange(year, index + 1)[1])


def _real_rates(raw, dates, price, lag):
    series = {c: [] for c in ALL_CODES}
    for row in _rows(raw / CPI, "month", dates[-1]):
        day = _month_end(row["month"], lag)
        if day > dates[-1]:
            continue
        for code in ALL_CODES:
            if row[code]:
                value = float(row[code])
                if not np.isfinite(value) or value <= 0:
                    raise ValueError(f"Invalid {code} consumer prices for {row['month']}")
                series[code].append((day, value))
    cpi, _ = _panel(dates, series)
    return np.log(price) + np.log(cpi[:, 1:]) - np.log(cpi[:, :1])


def _reports(raw, end):
    reports = {c: [] for c in CURRENCIES}
    for row in _rows(raw / POSITIONS, "first_usable_ecb_fixing", end):
        code = row["currency"]
        day = date.fromisoformat(row["report_date"])
        usable = date.fromisoformat(row["first_usable_ecb_fixing"])
        interest = int(row["open_interest"])
        if interest <= 0:
            raise ValueError(f"Invalid open interest for {code} on {day}")
        net = (int(row["noncomm_long"]) - int(row["noncomm_short"])) / interest
        reports[code].append((usable, day, net))
    return reports


def _crowd_readings(reports, history, leaving):
    """Rank a position only against a full, unbroken stretch of weekly reports."""
    reports = sorted(reports)
    longest = timedelta(days=7 * history + 4)  # room for one missing week or a holiday
    net = np.array([value for _, _, value in reports])
    readings = []
    for i, (usable, _, value) in enumerate(reports):
        past = i - leaving
        change = value - net[past] if past >= 0 else np.nan
        rank = np.nan
        first = past + 1 - history
        if first >= 0 and reports[past][1] - reports[first][1] <= longest:
            window = net[first : past + 1]
            rank = np.mean(window <= net[past])
        readings.append((usable, (value, rank, change)))
    return readings


def _crowd(raw, dates, rules):
    reports = _reports(raw, dates[-1])
    net = np.full((len(dates), len(CURRENCIES)), np.nan)
    age = np.full_like(net, np.nan)
    rank = np.full_like(net, np.nan)
    change = np.full_like(net, np.nan)
    for j, code in enumerate(CURRENCIES):
        readings = _crowd_readings(reports[code], rules["history_weeks"], rules["leaving_weeks"])
        for t, values, days in _latest(dates, readings):
            net[t, j], rank[t, j], change[t, j] = values
            age[t, j] = days
    return net, age, rank, change


def load_market(rules: dict, *, final: bool = False, folder: Path = ROOT / "data") -> Market:
    """Include warmup, and cut off the raw observations before building any readings."""
    folder = Path(folder)
    if final and folder == ROOT / "data":
        check_freeze(ROOT)
    _verify(folder)
    raw = folder / "raw"
    periods = rules["periods"]
    end = periods["final_end" if final else "development_end"]
    dates, price = _prices(raw, periods["warmup_start"], end, rules["sizing"]["stress_gap"])
    rate, usd_rate, rate_age = _rates(raw, dates)
    real_rate = _real_rates(raw, dates, price, rules["value"]["cpi_lag_months"])
    crowd, crowd_age, history, change = _crowd(raw, dates, rules["crowd"])
    return Market(
        dates, price, rate, usd_rate, rate_age, real_rate, crowd, crowd_age, history, change
    )
