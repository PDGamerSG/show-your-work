import { chapterOf, placeIn } from "@/lib/chapters"
import { fetchEarly } from "@/lib/data"
import type { Period } from "@/lib/types"
import { PARTS } from "./chapters"
import { readRoute } from "./route"
import { VIEWS } from "./views"

/** The files that the first screen of each part reads. A missing one here only costs time. */
const FILES: Record<string, (p: Period) => string[]> = {
  guide: () => [],
  overview: (p) => [
    `lab/board/${p}.json`,
    ...["equity", "summary", "factors"].map((f) => `${p}/${f}.json`),
  ],
  trades: (p) => [`lab/blotter/${p}.json`],
  builder: () => ["lab/pack.json"],
  shock: (p) => [`lab/shock/${p}.json`],
  mix: () => ["lab/mix.json"],
  exchange: () => [],
  five: (p) => [
    "teams.json",
    ...["factors", "backers", "summary"].map((f) => `${p}/${f}.json`),
  ],
  decisions: (p) => [
    ...["lineup", "days", "stories", "calls", "trades", "factors"].map(
      (f) => `${p}/${f}.json`
    ),
    "your_trade.json",
  ],
  result: (p) => [
    ...["summary", "equity", "months", "envelope", "trades", "money"].map(
      (f) => `${p}/${f}.json`
    ),
    `${p}/leaving_out.json`,
    "development/same_money.json",
    "final/same_money.json",
    "tuning.json",
  ],
  risks: (p) => [
    ...["dollar", "crashes", "limits", "refused", "late", "waiting"].map(
      (f) => `${p}/${f}.json`
    ),
    `${p}/rules_off.json`,
    `${p}/fire_drill.json`,
    ...["development", "final"].flatMap((x) => [
      `${x}/choosing.json`,
      `${x}/known_factors.json`,
    ]),
    "drills.json",
  ],
  checks: () => [
    "peeking.json",
    "receipt.json",
    "development/noticing.json",
    "final/noticing.json",
    "classroom.json",
  ],
  lab: () =>
    ["textbook", "selling", "calendar", "desk", "news", "ready"].map(
      (f) => `lab/${f}.json`
    ),
  book: (p) => [`${p}/real_order.json`, `${p}/worse_fills.json`],
}

/** Get one part ready: its code and its files, side by side. */
export function warm(id: string, period: Period): Promise<unknown> {
  FILES[id]?.(period).forEach(fetchEarly)
  const load = (PARTS[id] ?? VIEWS.find((v) => v.id === id))?.load
  // If this fails, opening the part tries again and shows the error.
  return load ? load().catch(() => {}) : Promise.resolve()
}

/** The part that an address opens. */
export function partOf(hash: string): { id: string; period: Period } {
  const route = readRoute(hash)
  const chapter = chapterOf(placeIn(hash))
  return { id: chapter?.id ?? route.view.id, period: route.period }
}

const saving = () => {
  const net = (
    navigator as { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection
  return !!net?.saveData || /2g|3g/.test(net?.effectiveType ?? "")
}

/** When the open part is done, get the others ready one by one, so that a click finds them here. */
export async function warmTheRest(open: string, period: Period) {
  if (saving()) return
  const idle = () =>
    new Promise<void>((next) =>
      window.requestIdleCallback
        ? window.requestIdleCallback(() => next(), { timeout: 1500 })
        : setTimeout(next, 200)
    )
  for (const id of Object.keys(FILES)) {
    if (id === open) continue
    await idle()
    await warm(id, period)
  }
}
