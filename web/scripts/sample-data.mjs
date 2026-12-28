// Writes MADE-UP data in the shape of docs/WEB_DATA.md, so the page can be built
// before the real numbers exist. The page shows a "Sample data" banner for it.
//
//   node scripts/sample-data.mjs           a small gain, then a loss in the final period
//   node scripts/sample-data.mjs --empty   no trades and missing numbers
//
// The numbers come from a random-number generator. They are not results.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../public/data")
const EMPTY = process.argv.includes("--empty")
const CURRENCIES = [
  "EUR",
  "JPY",
  "GBP",
  "CHF",
  "AUD",
  "NZD",
  "CAD",
  "SEK",
  "NOK",
]
const NAMES = {
  EUR: "euro",
  JPY: "yen",
  GBP: "pound",
  CHF: "Swiss franc",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CAD: "Canadian dollar",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
}
const FACTORS = [
  [
    "trend",
    "Trend",
    "Has it been rising?",
    "Prices that rose over months have sometimes kept rising.",
  ],
  [
    "carry",
    "Carry",
    "Does it pay more interest than the dollar?",
    "Higher interest pays the holder for taking risk.",
  ],
  [
    "value",
    "Value",
    "Is it cheap after inflation?",
    "Prices far from normal have sometimes drifted back.",
  ],
  [
    "storm",
    "Storm",
    "Is the market panicking?",
    "In a panic, people leave the high-interest currencies first.",
  ],
  [
    "crowd",
    "Crowd",
    "Is a crowded bet breaking up?",
    "When many people leave one bet together, the price moves with them.",
  ],
]

// Never write over anything this script did not make itself.
const indexFile = join(OUT, "index.json")
const madeHere =
  existsSync(indexFile) &&
  JSON.parse(readFileSync(indexFile, "utf8")).sample === true
if (existsSync(OUT) && readdirSync(OUT).length > 0 && !madeHere) {
  console.error(
    "web/public/data holds data this script did not make. Move it away first."
  )
  process.exit(1)
}

let seed = 7
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const normal = () =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
const pick = (list) => list[Math.floor(random() * list.length)]
const round = (x, digits = 6) => Number(x.toFixed(digits))
const write = (path, value) => {
  const file = join(OUT, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(value))
}
const weekdays = (start, end) => {
  const days = []
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86_400_000) {
    const day = new Date(t)
    if (day.getUTCDay() % 6 !== 0) days.push(day.toISOString().slice(0, 10))
  }
  return days
}
/** A random walk that ends exactly at `end`. */
const walk = (n, end, step) => {
  const path = [0]
  for (let i = 1; i < n; i++) path.push(path[i - 1] + normal() * step)
  const gap = end - path[n - 1]
  return path.map((y, i) => y + (gap * i) / (n - 1))
}

function reading(factor, vote) {
  const n = (low, high, digits = 1) =>
    (low + random() * (high - low)).toFixed(digits)
  return {
    trend: `${vote > 0 ? "Up" : "Down"} over ${pick([2, 3])} of 3 periods`,
    carry:
      vote === 0
        ? `Pays ${n(0, 0.5, 2)}% more than the dollar`
        : `Pays ${n(0.6, 4, 2)}% ${vote > 0 ? "more" : "less"} than the dollar`,
    value:
      vote === 0
        ? `${n(0, 4, 0)}% from its usual level`
        : `${n(6, 22, 0)}% ${vote > 0 ? "cheap" : "dear"}`,
    storm:
      vote === 0
        ? `Moves are ${n(0.7, 1.4)} times normal`
        : `Moves are ${n(1.6, 3)} times normal`,
    crowd:
      vote === 0
        ? "No extreme crowd"
        : `A crowded ${vote > 0 ? "sell" : "buy"} is breaking up`,
  }[factor]
}

function decide(currency, last) {
  const chance = [0.98, 0.7, 0.55, 0.15, 0.1]
  const votes = EMPTY
    ? [0, 0, 0, 0, 0]
    : chance.map((c) => (random() < c ? pick([-1, 1]) : 0))
  const net = votes.reduce((a, b) => a + b, 0)
  const wanted = net >= 2 ? "BUY" : net <= -2 ? "SELL" : "STAY OUT"
  let gate = "OK"
  if (wanted !== "STAY OUT")
    gate = pick([
      "OK",
      "OK",
      "OK",
      "OK",
      "CUT_TO_FIT",
      "NO_ROOM",
      "COOLING_OFF",
    ])
  const refused = gate === "NO_ROOM" || gate === "COOLING_OFF"
  const action = refused ? "STAY OUT" : wanted
  const size =
    action === "STAY OUT"
      ? 0
      : round((0.08 + random() * 0.2) * (gate === "CUT_TO_FIT" ? 0.5 : 1), 4)
  const buys = votes.filter((v) => v > 0).length
  const sells = votes.filter((v) => v < 0).length
  const tally = `${buys} say buy, ${sells} say sell, ${5 - buys - sells} ${5 - buys - sells === 1 ? "has" : "have"} no view.`
  const short = 2 - Math.abs(net)
  return {
    currency,
    votes,
    readings: FACTORS.map(([id], i) => reading(id, votes[i])),
    net_votes: net,
    action,
    order: action === "STAY OUT" ? "none" : pick(["open", "hold", "hold"]),
    gate,
    size_limit: size
      ? pick(["planned loss", "stress loss", "position cap"])
      : "",
    weight: action === "SELL" ? -size : size,
    planned_loss: round(size * 0.022),
    stress_loss: round(size * 0.08),
    sentence:
      `${action} ${action === "STAY OUT" ? "of " : ""}the ${NAMES[currency]}. ${tally} ` +
      (refused
        ? "The votes were enough, but the risk check refused."
        : wanted === "STAY OUT"
          ? "It takes a lead of two."
          : "A lead of two is enough."),
    flip:
      wanted === "STAY OUT"
        ? net === 0
          ? "Two more votes on the same side would have made this a trade."
          : `${short === 1 ? "One more" : "Two more"} ${net > 0 ? "buy" : "sell"} vote${short === 1 ? "" : "s"} would have made this a ${net > 0 ? "BUY" : "SELL"}.`
        : `${Math.abs(net) - 1 === 1 ? "One vote" : `${Math.abs(net) - 1} votes`} fewer and this would have been STAY OUT.`,
    next_20: last || EMPTY ? null : round(normal() * 0.03, 4),
  }
}

/** Made-up amounts that add up, like the real file. */
function makeMoney(total) {
  const label =
    "Looked at after the development result, not promised in advance."
  const line = (price, interest, costs, markup) => ({
    price,
    interest,
    costs,
    markup,
    net: price + interest + costs + markup,
  })
  const net = Math.round(total * 1e6)
  const bridge = EMPTY
    ? line(0, 0, 0, 0)
    : line(net + 53000 - 30000, 30000, -41000, -12000)
  const share = Object.fromEntries(
    Object.entries(bridge).map(([key, value]) => [key, value / 5])
  )
  const rule = (id, name, what_it_does, what_it_did, times_used, word) => ({
    rule: id,
    name,
    what_it_does,
    what_it_did: EMPTY ? "It never had to act." : what_it_did,
    times_used: EMPTY ? 0 : times_used,
    return_with: total,
    return_without: EMPTY || times_used === 0 ? total : total - 0.02,
    effect_low: EMPTY || times_used === 0 ? 0 : 0.005,
    effect_high: EMPTY || times_used === 0 ? 0 : 0.035,
    word: EMPTY ? "never used" : word,
  })
  return {
    label,
    answer: EMPTY
      ? "No money moved. The system never traded."
      : "Made-up answer: charges took $53,000.",
    bridge,
    factors: {
      answer: "Made-up answer: every factor has the same share.",
      rows: FACTORS.map(([factor, name]) => ({ factor, name, ...share })),
      total: bridge,
    },
    system: {
      label,
      answer: EMPTY
        ? "The system never traded, so there is nothing to compare."
        : "Made-up answer: the real dates beat 640 of 999 fakes.",
      beaten: EMPTY ? 0 : 640,
      fakes: 999,
      real_net: bridge.net,
      middle_fake: EMPTY ? 0 : bridge.net - 9000,
    },
    rules: {
      answer: EMPTY
        ? "No rule ever had to act."
        : "Made-up answer: one helped.",
      rows: [
        rule(
          "stop",
          "The stop",
          "Closes a losing trade.",
          "Closed 12 trades.",
          12,
          "helped"
        ),
        rule(
          "drawdown",
          "The drawdown rule",
          "Cuts positions after a fall.",
          "",
          0,
          "never used"
        ),
        rule(
          "daily_monthly",
          "The daily and monthly limits",
          "Refuse new trades.",
          "",
          0,
          "never used"
        ),
      ],
    },
    storms: EMPTY
      ? {
          answer: "There were no stormy days, so Storm never voted.",
          total: 0,
          between: 0,
          episodes: [],
        }
      : {
          answer: "Made-up answer: two storms.",
          total: 8000,
          between: 1000,
          episodes: [
            { from: "2008-09-22", to: "2008-10-22", days: 23, gain: 12000 },
            { from: "2010-05-06", to: "2010-05-06", days: 1, gain: -5000 },
          ],
        },
  }
}

/** One made-up trade. The words say so, and the bill still adds up. */
function makeStory(days) {
  const at = days.slice(200, 240)
  const prices = walk(at.length, 0.04, 0.004).map((x) => round(1.3 + x))
  return {
    picked: "A made-up trade",
    why_picked: "Made-up numbers, to build the page.",
    id: `${at[20]}-EUR`,
    title: "We bought the euro and made $1,000",
    currency: "EUR",
    side: "BUY",
    decided: at[20],
    opened: at[21],
    closed: at.at(-1),
    votes: [1, 1, 0, 0, 0],
    readings: FACTORS.map(([id], i) => reading(id, i < 2 ? 1 : 0)),
    steps: [
      "Why we bought",
      "The plan, and what could go wrong",
      "The order",
      "While we held it",
      "Why we closed it",
      "The bill",
      "Plan and result",
    ].map((title) => ({ title, text: "Made-up text for this step." })),
    bill: [
      { name: "Price change", amount: 1040.5 },
      { name: "Interest gap between the two currencies", amount: 12.25 },
      { name: "Daily charge for keeping it open", amount: -8.75 },
      { name: "Charge on 2 orders", amount: -44 },
    ],
    net_pnl: 1000,
    planned_loss: 5000,
    lesson: "This trade is made up, so it teaches nothing.",
    per: 1,
    entry: prices[21],
    stop: round(prices[21] - 0.03),
    exit: prices.at(-1),
    dates: at,
    prices,
  }
}

function makePeriod(period, start, end, growth, featured) {
  const days = weekdays(start, end)
  const total = EMPTY ? 0 : growth
  const weekly = days.filter(
    (d, i) => new Date(d).getUTCDay() === 5 || i === days.length - 1
  )
  const curve = (gain, step) =>
    walk(weekly.length, gain, step).map((x) => Math.round(1e6 * (1 + x)))
  const system = curve(total, EMPTY ? 0 : 0.005)
  let peak = 0
  const drawdown = system.map(
    (v) => ((peak = Math.max(peak, v)), round(v / peak - 1))
  )
  const worst = Math.min(...drawdown)
  const low = drawdown.indexOf(worst)
  const span = days.length / 252

  const firstOfMonth = [...new Set(days.map((d) => d.slice(0, 7)))]
  const months = firstOfMonth.map((month) => {
    const r = EMPTY ? 0 : round(total / firstOfMonth.length + normal() * 0.013)
    return { month, return: r, hit: r >= 0.0033 }
  })
  const hits = months.filter((m) => m.hit).length

  const verdicts = [
    ["better", 996],
    ["unsure", 871],
    ["worse", 402],
    ["unsure", 640],
    ["worse", 188],
  ]
  const factors = []
  const lineup = []
  FACTORS.forEach(([factor, name, question, reason], i) => {
    const [kind, beaten] = verdicts[period === "final" ? (i + 2) % 5 : i]
    const fakes = Array.from({ length: 999 }, () =>
      round(0.001 + normal() * 0.004)
    ).sort((a, b) => a - b)
    const lift = round((fakes[beaten - 1] + fakes[beaten]) / 2)
    const p = (1000 - beaten) / 1000
    factors.push({
      factor,
      name,
      question,
      reason,
      removal_lift: EMPTY ? null : lift,
      removal_low: EMPTY ? null : round(lift - 0.009),
      removal_high: EMPTY ? null : round(lift + 0.01),
      removal_p_holm: EMPTY ? null : round(Math.min(1, p * 5), 3),
      fair_share: EMPTY ? null : round(lift * 0.8),
      alone: EMPTY ? null : round(normal() * 0.006),
      fakes_beaten: EMPTY ? null : beaten,
      fakes: 999,
      p_raw: EMPTY ? null : p,
      p_holm: EMPTY ? null : round(Math.min(1, p * 5), 3),
      fake_median: EMPTY ? null : fakes[499],
      fake_p95: EMPTY ? null : fakes[949],
      best_year: 2020,
      best_year_share: EMPTY ? null : [0.75, 0.4, null, 1.3, 0.3][i],
      votes_cast: EMPTY ? 0 : [0.98, 0.7, 0.55, 0.12, 0.09][i],
      verdict:
        EMPTY || kind === "unsure"
          ? "Can't tell"
          : kind === "better"
            ? "Better than luck"
            : "No better than luck",
    })
    const real = Math.floor(random() * 6)
    const ends = Array.from(
      { length: 6 },
      (_, k) => (k === real ? lift : pick(fakes)) * span
    )
    lineup.push({
      factor,
      dates: weekly,
      curves: ends.map((e) =>
        walk(weekly.length, e, 0.0035).map((x) => round(x, 5))
      ),
      real_index: real,
      all_fakes: EMPTY ? [] : [...fakes].sort(() => random() - 0.5),
    })
  })

  const years = {}
  days.forEach((day, i) => {
    const year = (years[day.slice(0, 4)] ??= {})
    year[day] = {
      equity:
        system[
          Math.min(
            Math.floor((i / days.length) * system.length),
            system.length - 1
          )
        ],
      size_factor: 1,
      currencies: CURRENCIES.map((c) => decide(c, i >= days.length - 20)),
    }
  })

  const trades = EMPTY ? 0 : 410
  write(`${period}/summary.json`, {
    period,
    start: days[0],
    end: days.at(-1),
    fixings: days.length,
    start_balance: 1e6,
    end_balance: system.at(-1),
    total_return: total,
    yearly_return: round(total / span),
    yearly_volatility: EMPTY ? 0 : 0.05,
    sharpe: EMPTY ? null : round(total / span / 0.05, 2),
    mean_daily_low: EMPTY ? null : -0.0001,
    mean_daily_high: EMPTY ? null : 0.0001,
    largest_drawdown: worst,
    drawdown_from: EMPTY
      ? null
      : weekly[system.indexOf(Math.max(...system.slice(0, low + 1)))],
    drawdown_to: EMPTY ? null : weekly[low],
    trades,
    wins: EMPTY ? 0 : 190,
    win_rate: EMPTY ? null : 0.463,
    average_win: EMPTY ? null : 5200,
    average_loss: EMPTY ? null : -4100,
    costs: EMPTY ? 0 : 41000,
    financing: EMPTY ? 0 : 12000,
    target_monthly: 0.0033,
    months: months.length,
    months_hit: hits,
    worst_trade_loss: EMPTY ? null : 0.012,
    worst_loss_against_plan: EMPTY ? null : 2.4,
    reading: EMPTY
      ? []
      : ["We can't tell whether it makes money.", "The target is ruled out."],
    planned_trade_loss: EMPTY ? null : 0.005,
    stress_trade_loss: EMPTY ? null : 0.02,
    cost_check: [0, 1, 2, 3].map((multiple) => ({
      multiple,
      total_return: EMPTY ? null : round(total + 0.045 * (1 - multiple)),
    })),
    claims: [
      [
        "The system makes money after costs",
        false,
        "Made-up detail: the range for an average day includes zero.",
      ],
      [
        "Each factor helps",
        false,
        "Made-up detail: one of five factors beat its fakes.",
      ],
      [
        "Risk limits work",
        true,
        "Made-up detail: no order broke a limit and both sets of books agree.",
      ],
      [
        "The monthly target is realistic",
        hits * 2 >= months.length,
        `Made-up detail: ${hits} of ${months.length} months reached it.`,
      ],
      [
        "The result survives higher costs",
        !EMPTY && total - 0.045 > 0,
        "Made-up detail: checked at twice the cost.",
      ],
    ].map(([claim, passed, detail], i) => ({
      id: i + 1,
      claim,
      passed: EMPTY && i !== 2 ? null : passed,
      detail,
    })),
  })
  write(`${period}/equity.json`, {
    dates: weekly,
    system,
    hold_all: curve(total - 0.06, 0.009),
    carry_only: curve(total + 0.05, 0.008),
    trend_only: curve(total - 0.1, 0.007),
    drawdown,
  })
  write(`${period}/months.json`, months)
  write(`${period}/factors.json`, factors)
  write(`${period}/lineup.json`, lineup)
  write(`${period}/dollar.json`, {
    share: EMPTY ? null : 0.7,
    low: EMPTY ? null : 0.65,
    high: EMPTY ? null : 0.75,
    random_share: EMPTY ? null : 0.6,
    random_low: EMPTY ? null : 0.5,
    random_high: EMPTY ? null : 0.68,
    random_tries: 999,
    random_as_high: EMPTY ? null : 12,
    by_count: EMPTY
      ? []
      : Array.from({ length: 9 }, (_, i) => ({
          positions: i + 1,
          days: 400 - 40 * i,
          share: round(0.55 + 0.05 * i),
        })),
    days_held: EMPTY ? 0 : 0.8,
    all_jump_loss: EMPTY ? 0 : 0.09,
    all_jump_date: EMPTY ? null : days[100],
  })
  write(`${period}/backers.json`, {
    label: "Made-up numbers.",
    trades,
    enter_votes: 2,
    rows: ["trend", "carry", "value", "storm", "crowd"].map((factor, i) => ({
      factor,
      had_view: round(trades * [1, 0.7, 0.6, 0.05, 0.2][i], 0),
      backed: round(trades * [0.9, 0.6, 0.5, 0.04, 0.2][i], 0),
      needed: round(trades * [0.8, 0.5, 0.4, 0.04, 0.1][i], 0),
      against: round(trades * [0.1, 0.1, 0.1, 0.01, 0][i], 0),
      with_one_other: round(trades * [0.6, 0.3, 0.2, 0, 0.1][i], 0),
    })),
  })
  write(`${period}/money.json`, makeMoney(total))
  write(`${period}/days.json`, { dates: days, featured })
  for (const [year, data] of Object.entries(years))
    write(`${period}/days/${year}.json`, data)
  write(`${period}/trades.json`, [])
  write(`${period}/stories.json`, EMPTY ? [] : [makeStory(days)])
}

rmSync(OUT, { recursive: true, force: true })
write("index.json", {
  periods: ["development", "final"],
  default: "final",
  commit: "sample0",
  rules_sha256: "0".repeat(64),
  data_sha256: "0".repeat(64),
  sample: true,
})
makePeriod("development", "2005-01-03", "2016-12-30", 0.034, [
  {
    date: "2008-10-08",
    currency: "JPY",
    title: "The week markets panicked",
    note: "Made-up numbers for a real date in the 2008 crisis.",
  },
  {
    date: "2015-01-15",
    currency: "CHF",
    title: "The day the Swiss franc jumped",
    note: "Made-up numbers for the day the Swiss central bank dropped its limit.",
  },
])
makePeriod("final", "2017-01-02", "2026-12-24", -0.027, [
  {
    date: "2020-03-19",
    currency: "NOK",
    title: "The rush for dollars",
    note: "Made-up numbers for a real date in March 2020.",
  },
  {
    date: "2022-09-26",
    currency: "GBP",
    title: "The pound's bad Monday",
    note: "Made-up numbers for a real date in September 2022.",
  },
])
write("drills.json", [
  {
    id: "knight",
    title: "The same order sent twice",
    story:
      "Knight Capital, 2012: old code kept sending orders that had already been filled.",
    injected: "Every order is sent a second time.",
    without_control: "The position is twice the size anyone asked for.",
    with_control:
      "The second copy is refused, because its number was already used.",
    caught_by: "Order numbers",
    passed: true,
  },
  {
    id: "future",
    title: "Tomorrow's price used today",
    story:
      "A common backtest mistake: the test reads a price before it was published.",
    injected: "One factor is given the next day's price.",
    without_control: "Profit looks wonderful.",
    with_control:
      "The check finds a vote that changes when later data is removed.",
    caught_by: "Cut-off test",
    passed: true,
  },
  {
    id: "jump",
    title: "A price that jumps past the stop",
    story:
      "Swiss franc, January 2015: the price moved further in minutes than most stops allow for.",
    injected: "A 17% jump against an open position.",
    without_control: "The loss is many times the plan.",
    with_control: "The position was already small enough to survive it.",
    caught_by: "Stress-loss size limit",
    passed: !EMPTY,
  },
])
console.log(`Made-up sample data written to ${OUT}`)
