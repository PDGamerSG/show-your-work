"""A small pool for Your call first, so a visitor need not fetch every year."""

from random import Random

from showwork.export import AHEAD, days
from showwork.study import Replay


def pool(years: dict, seed: int) -> dict:
    opened, stayed, refused = [], [], []
    held = set()
    for year in sorted(years):
        for date, day in sorted(years[year].items()):
            for row in day["currencies"]:
                currency = row["currency"]
                # Yesterday's orders filled before today's vote. Exclude reversals too.
                was_open = currency in held
                if row["weight"]:
                    held.add(currency)
                else:
                    held.discard(currency)
                if was_open or row["next_20"] is None:
                    continue
                case = {"date": date, "currency": currency}
                for key in ("readings", "action", "gate", "next_20"):
                    case[key] = row[key]
                if row["order"] == "open":
                    opened.append(case)
                elif row["gate"] == "OK":
                    stayed.append(case)
                else:
                    refused.append(case)

    # Count all eligible openings before drawing the smaller pool. A flat price is no hit.
    hits = sum(row["next_20"] * (1 if row["action"] == "BUY" else -1) > 0 for row in opened)
    draw = Random(seed)
    pairs = 2 * len(refused)
    return {
        "seed": seed,
        "ahead": AHEAD,
        "trades": len(opened),
        "hits": hits,
        "opened": draw.sample(opened, min(pairs, len(opened))),
        "stayed": draw.sample(stayed, min(pairs, len(stayed))),
        "refused": refused,
    }


def calls(replay: Replay, rules: dict) -> dict:
    return pool(days(replay, rules), rules["evidence"]["seed"])
