"""Rules for a single position and for the whole account."""

from dataclasses import dataclass
from math import isclose, isfinite

from .types import Gate

RECOVERY_GAIN = 0.03  # The restart rule in DESIGN.md.


def wanted_size(volatility: float, currency: str, sizing: dict) -> tuple[float, str]:
    distance = volatility * sizing["stop_sigmas"]
    planned = sizing["planned_loss"] / distance if distance else float("inf")
    stress = sizing["stress_loss"] / sizing["stress_gap"][currency]
    cap = sizing["position_cap"]
    if planned <= stress and planned <= cap:
        return planned, "planned loss"
    if stress <= cap:
        return stress, "stress loss"
    return cap, "position cap"


def stop_hit(side: int, entry: float, price: float, distance: float) -> bool:
    # With a flat price history the first adverse move counts, a flat day does not.
    if side == 1:
        return price < entry and price <= entry * (1 - distance)
    return price > entry and price >= entry * (1 + distance)


def entry_gate(price: float, account_gate: Gate, cooling: bool) -> Gate:
    if not isfinite(price) or price <= 0:
        return Gate.MISSING_PRICE
    if account_gate != Gate.OK:
        return account_gate
    if cooling:
        return Gate.COOLING_OFF
    return Gate.OK


def room(wanted: float, side: int, gross: float, net: float, limits: dict) -> tuple[float, Gate]:
    """Gross and net already include the orders accepted for the next fixing."""
    available = min(limits["gross"] - gross, limits["net_dollar"] - side * net)
    # Exits can leave the other side over its cap. A new order must fit both sides.
    if side * net + min(wanted, available) < -limits["net_dollar"]:
        return 0.0, Gate.NO_ROOM
    minimum = wanted * limits["min_room"]
    if available < minimum and not isclose(available, minimum, rel_tol=1e-12):
        return 0.0, Gate.NO_ROOM
    if available < wanted:
        return available, Gate.CUT_TO_FIT
    return wanted, Gate.OK


@dataclass(slots=True)
class Ladder:
    high: float
    peak: float
    factor: float = 1.0
    retired: bool = False
    restart: int | None = None
    recovery_end: int | None = None
    recovery_base: float = 0.0

    def step(self, t: int, equity: float, limits: dict) -> Gate:
        """Update once per fixing. The factor applies to orders placed today."""
        self.high = max(self.high, equity)
        if self.retired or equity <= self.high * (1 - limits["retire_drawdown"]):
            self.retired = True
            self.factor = 0.0
            return Gate.RETIRED

        if self.restart is not None:
            if t < self.restart:
                return Gate.DRAWDOWN_PAUSE
            self.restart = None
            self.peak = equity
            self.recovery_base = equity
            self.recovery_end = t + limits["recover_days"]

        self.peak = max(self.peak, equity)
        if equity <= self.peak * (1 - limits["flat_drawdown"]):
            self.factor = 0.0
            self.restart = t + limits["flat_days"]
            return Gate.DRAWDOWN_PAUSE

        if self.recovery_end is not None and (
            t >= self.recovery_end or equity >= self.recovery_base * (1 + RECOVERY_GAIN)
        ):
            self.recovery_end = None
        below_cut = equity <= self.peak * (1 - limits["halve_drawdown"])
        self.factor = 0.5 if below_cut or self.recovery_end is not None else 1.0
        return Gate.OK
