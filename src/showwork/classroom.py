"""The fake test on made-up school data: did the programme work, or did we get lucky?

Every school, class and score here is invented. Nothing is read from a file.
A whole class joins a programme or does not, so a fake moves the "joined" label
between whole classes. This is a small version of a known idea, the permutation test.
"""

import numpy as np

from .evidence import fake_rank, verdict

CLASSES = [f"{school} {number}" for school in ("Hill", "Lake", "Mill", "Park") for number in "1234"]
PUPILS = 25  # in every class
USUAL_GROWTH = 6  # points in a term
CLASS_SPREAD = 3  # a good teacher or a noisy room moves the whole class
PUPIL_SPREAD = 9
FAKES = 999

# We chose seed 378 because its useless programme happens to look good. Most seeds do not.
EXAMPLES = [
    dict(name="Reading club", seed=378, effect=0, joining=8),
    dict(name="Maths games", seed=33, effect=5, joining=8),
    dict(name="New timetable", seed=2, effect=0, joining=16),
]


def invent(rng, effect, joining):
    """Draw lots for who joins. Return pupils' growth, one row per class, and who joined."""
    joined = rng.permutation(np.arange(len(CLASSES)) < joining)
    class_luck = rng.normal(0, CLASS_SPREAD, (len(CLASSES), 1))
    pupil_luck = rng.normal(0, PUPIL_SPREAD, (len(CLASSES), PUPILS))
    growth = USUAL_GROWTH + effect * joined[:, None] + class_luck + pupil_luck
    return np.rint(growth), joined


def gap(growth, joined):
    """Average growth of those who joined, minus the average of those who did not."""
    others = ~joined
    difference = joined @ growth / joined.sum(axis=-1) - others @ growth / others.sum(axis=-1)
    return np.round(difference, 9)  # so that equal gaps count as ties


def fake_gaps(growth, joined, rng, count):
    """Keep every score where it is. Deal the same labels out again, count times."""
    labels = rng.permuted(np.tile(joined, (count, 1)), axis=1)
    return gap(growth, labels)


def refusal(joined):
    """Why no fair comparison exists, or an empty string if one does."""
    inside, outside = int(joined.sum()), int((~joined).sum())
    if outside == 0:
        return "Every class joined, so there is no class to compare them with."
    if inside == 0:
        return "No class joined, so there is nothing to test."
    if inside == 1:
        return "Only one class joined. We cannot tell the programme from its teacher."
    if outside == 1:
        return "Only one class went without. We cannot tell the programme from that one teacher."
    return ""


def judge(growth, joined, rng, count=FAKES):
    """Rank the real gap among its fakes. Growth is one number for each label."""
    reason = refusal(joined)
    if reason:
        return {"verdict": None, "reason": reason}
    real, fakes = float(gap(growth, joined)), fake_gaps(growth, joined, rng, count)
    beaten, p = fake_rank(real, fakes)
    word = verdict(p, real, np.median(fakes))
    return {"verdict": word, "gap": real, "fakes_beaten": beaten, "p": p, "fakes": fakes.tolist()}


def run_example(name, seed, effect, joining):
    rng = np.random.default_rng(seed)
    growth, joined = invent(rng, effect, joining)
    averages = growth.mean(axis=1)  # classes are the same size, so each counts the same
    rows = zip(CLASSES, averages.tolist(), joined.tolist(), strict=True)
    classes = [{"name": n, "growth": round(g, 2), "joined": j} for n, g, j in rows]
    return {"name": name, "effect": effect, "classes": classes, **judge(averages, joined, rng)}


def false_success(seed=1, worlds=2000, count=199):
    """How often each shuffle calls a useless programme "Better than luck", with a 95% range."""
    rng = np.random.default_rng(seed)
    wins = {"by_class": 0, "by_pupil": 0}
    for _ in range(worlds):
        growth, joined = invent(rng, effect=0, joining=8)
        by_class = judge(growth.mean(axis=1), joined, rng, count)
        # The trap: pretend every pupil joined alone, and shuffle pupils between classes.
        by_pupil = judge(growth.ravel(), np.repeat(joined, PUPILS), rng, count)
        wins["by_class"] += by_class["verdict"] == "Better than luck"
        wins["by_pupil"] += by_pupil["verdict"] == "Better than luck"
    return {"worlds": worlds, **{name: share(won, worlds) for name, won in wins.items()}}


def share(won, tries):
    rate = won / tries
    margin = 1.96 * (rate * (1 - rate) / tries) ** 0.5
    return {"rate": rate, "low": max(0.0, rate - margin), "high": min(1.0, rate + margin)}


def run_classroom():
    """Everything the page needs. The same every time, because every seed is fixed."""
    examples = [run_example(**example) for example in EXAMPLES]
    return {"pupils_per_class": PUPILS, "examples": examples, "trap": false_success()}
