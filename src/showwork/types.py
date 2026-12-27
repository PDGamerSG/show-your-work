"""The shared vocabulary. Every module passes these objects and nothing else."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from enum import StrEnum

import numpy as np

CURRENCIES = ("EUR", "JPY", "GBP", "CHF", "AUD", "NZD", "CAD", "SEK", "NOK")
FACTORS = ("trend", "carry", "value", "storm", "crowd")


@dataclass(frozen=True)
class Market:
    """What was knowable at each daily fixing. T fixings, N currencies.

    Row t holds only values published by fixing t. NaN means not available.
    """

    dates: tuple[date, ...]
    price: np.ndarray  # [T, N] US dollars for one unit of the currency
    rate: np.ndarray  # [T, N] policy interest rate, percent a year
    usd_rate: np.ndarray  # [T]
    rate_age: np.ndarray  # [T, N] calendar days since the older of the two rates was observed
    real_rate: np.ndarray  # [T, N] log real exchange rate, up means the currency is dearer
    crowd: np.ndarray  # [T, N] speculators' net position as a share of open interest
    crowd_age: np.ndarray  # [T, N] calendar days since the report was usable
    crowd_history: np.ndarray  # [T, N] percentile of `crowd` in its past, 0 to 1
    crowd_change: np.ndarray  # [T, N] change in `crowd` over the leaving window


@dataclass(frozen=True)
class Votes:
    """Each factor votes +1 (buy the currency), -1 (sell it) or 0 (no view)."""

    vote: np.ndarray  # int8 [T, N, 5], in FACTORS order
    reading: np.ndarray  # float [T, N, 5], the number behind each vote, for the reason sentence


class Action(StrEnum):
    BUY = "BUY"
    SELL = "SELL"
    STAY_OUT = "STAY OUT"


class Order(StrEnum):
    OPEN = "open"
    CLOSE = "close"
    HOLD = "hold"
    RESIZE = "resize"
    NONE = "none"


class Gate(StrEnum):
    """The one risk rule that decided. Checked in this order."""

    OK = "OK"
    MISSING_PRICE = "MISSING_PRICE"
    RETIRED = "RETIRED"
    DRAWDOWN_PAUSE = "DRAWDOWN_PAUSE"
    MONTHLY_LOSS = "MONTHLY_LOSS"
    DAILY_LOSS = "DAILY_LOSS"
    COOLING_OFF = "COOLING_OFF"
    NO_ROOM = "NO_ROOM"
    CUT_TO_FIT = "CUT_TO_FIT"
    STOP_LOSS = "STOP_LOSS"


@dataclass(frozen=True)
class Decision:
    """Why the system did what it did for one currency at one fixing. STAY OUT is recorded too."""

    day: date
    currency: str
    votes: tuple[int, int, int, int, int]
    net_votes: int
    action: Action  # what the system wants after the risk check
    order: Order  # what it does at the next fixing
    gate: Gate
    size_limit: str  # "planned loss", "stress loss", "position cap" or ""
    weight: float  # signed share of equity ordered, 0 when out
    planned_loss: float  # share of equity lost at the stop
    stress_loss: float  # share of equity lost in the stress jump


@dataclass(frozen=True)
class Trade:
    currency: str
    side: int  # +1 long, -1 short
    opened: date
    closed: date
    entry: float
    exit: float
    units: float  # largest size held
    price_pnl: float
    carry_pnl: float
    costs: float
    net_pnl: float
    planned_loss: float  # dollars at risk at the stop when opened
    exit_reason: str  # "votes", "stop", "drawdown", "retired" or "end of test"
    halvings: tuple[date, ...] = ()  # fill dates, so the second book can rebuild units


@dataclass(frozen=True)
class Result:
    """One complete replay. Daily arrays line up with `dates`."""

    dates: tuple[date, ...]
    equity: np.ndarray
    price_pnl: np.ndarray
    carry_pnl: np.ndarray
    costs: np.ndarray
    gross: np.ndarray  # gross exposure as a share of equity
    size_factor: np.ndarray  # drawdown ladder: 1, 0.5 or 0
    trades: tuple[Trade, ...]
    decisions: tuple[Decision, ...] = field(default=(), repr=False)
    cost_multiple: float = 1.0

    @property
    def returns(self) -> np.ndarray:
        previous = np.concatenate(([self.equity[0]], self.equity[:-1]))
        return self.equity / previous - 1.0
