import type {
  Backers,
  Classroom,
  Days,
  Dollar,
  Drill,
  Envelope,
  Equity,
  Factor,
  Index,
  Lineup,
  Money,
  Month,
  Period,
  Story,
  Summary,
  Tuning,
  Year,
} from "./types"

/** What went wrong, in words a visitor can act on. */
export class DataError extends Error {
  readonly kind: "missing" | "network" | "broken"
  readonly path: string

  constructor(kind: DataError["kind"], path: string, message: string) {
    super(message)
    this.name = "DataError"
    this.kind = kind
    this.path = path
  }
}

type Check = (value: unknown) => boolean

const isObject: Check = (v) =>
  typeof v === "object" && v !== null && !Array.isArray(v)
const has =
  (...keys: string[]): Check =>
  (v) =>
    isObject(v) && keys.every((key) => key in (v as object))
const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check)

/** The lineup must have six curves and an answer that points at one of them. */
const isLineup: Check = (v) => {
  if (!has("factor", "dates", "curves", "real_index", "all_fakes")(v))
    return false
  const { curves, real_index } = v as Lineup
  return (
    Array.isArray(curves) && curves.length === 6 && Boolean(curves[real_index])
  )
}

/** Every mix of the knobs needs a result in both periods. */
const isTuning: Check = (v) => {
  if (!has("label", "knobs", "ours", "outcome", "other_sets")(v)) return false
  const { knobs, ours, development, final } = v as Tuning
  if (!listOf(has("setting", "values"))(knobs)) return false
  const mixes = knobs.reduce((n, knob) => n * knob.values.length, 1)
  return (
    ours < mixes &&
    [development, final].every((period) =>
      [period?.returns, period?.trades, period?.falls].every(
        (list) => Array.isArray(list) && list.length === mixes
      )
    )
  )
}

async function read<T>(path: string, check: Check): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  } catch {
    throw new DataError(
      "network",
      path,
      `Could not reach data/${path}. Check that the page is served by a web server.`
    )
  }
  if (response.status === 404) {
    throw new DataError(
      "missing",
      path,
      `data/${path} is not here. Run "showwork web" to write it.`
    )
  }
  if (!response.ok) {
    throw new DataError(
      "network",
      path,
      `data/${path} answered with error ${response.status}.`
    )
  }
  const text = await response.text()
  // Some servers answer a missing file with the page itself.
  if (text.trimStart().startsWith("<")) {
    throw new DataError(
      "missing",
      path,
      `data/${path} is not here. Run "showwork web" to write it.`
    )
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new DataError("broken", path, `data/${path} is not valid JSON.`)
  }
  if (!check(value)) {
    throw new DataError(
      "broken",
      path,
      `data/${path} does not match docs/WEB_DATA.md.`
    )
  }
  return value as T
}

const kept = new Map<string, Promise<unknown>>()

/** Each file is read once. A failed read is forgotten, so "Try again" really tries again. */
function once<T>(path: string, check: Check): Promise<T> {
  const found = kept.get(path)
  if (found) return found as Promise<T>
  const promise = read<T>(path, check)
  kept.set(path, promise)
  promise.catch(() => kept.delete(path))
  return promise
}

export function forgetAll() {
  kept.clear()
}

export const load = {
  index: () => once<Index>("index.json", has("periods", "default")),
  drills: () =>
    once<Drill[]>("drills.json", listOf(has("id", "title", "passed"))),
  classroom: () =>
    once<Classroom>(
      "classroom.json",
      has("pupils_per_class", "examples", "trap")
    ),
  tuning: () => once<Tuning>("tuning.json", isTuning),
  summary: (p: Period) =>
    once<Summary>(
      `${p}/summary.json`,
      has("start", "end", "total_return", "trades", "cost_check", "claims")
    ),
  equity: (p: Period) =>
    once<Equity>(
      `${p}/equity.json`,
      has("dates", "system", "hold_all", "drawdown")
    ),
  envelope: (p: Period) =>
    once<Envelope>(`${p}/envelope.json`, has("fans", "misreadings", "system")),
  months: (p: Period) =>
    once<Month[]>(`${p}/months.json`, listOf(has("month", "return", "hit"))),
  factors: (p: Period) =>
    once<Factor[]>(
      `${p}/factors.json`,
      listOf(has("factor", "name", "verdict"))
    ),
  lineup: (p: Period) => once<Lineup[]>(`${p}/lineup.json`, listOf(isLineup)),
  dollar: (p: Period) =>
    once<Dollar>(
      `${p}/dollar.json`,
      has("share", "random_share", "by_count", "all_jump_loss")
    ),
  money: (p: Period) =>
    once<Money>(
      `${p}/money.json`,
      has("answer", "bridge", "factors", "system", "rules", "storms")
    ),
  backers: (p: Period) =>
    once<Backers>(
      `${p}/backers.json`,
      (v) =>
        has("label", "trades", "enter_votes", "rows")(v) &&
        listOf(has("factor", "had_view", "backed", "needed", "with_one_other"))(
          (v as Backers).rows
        )
    ),
  days: (p: Period) => once<Days>(`${p}/days.json`, has("dates", "featured")),
  stories: (p: Period) =>
    once<Story[]>(
      `${p}/stories.json`,
      listOf(has("id", "title", "steps", "bill", "lesson", "dates", "prices"))
    ),
  year: (p: Period, year: string) =>
    once<Year>(`${p}/days/${year}.json`, isObject),
}
