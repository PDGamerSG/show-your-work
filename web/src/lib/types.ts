// The shapes in docs/WEB_DATA.md. A number the exporter could not compute is null.
export type Num = number | null

export type Period = "development" | "final"
export type FactorId = "trend" | "carry" | "value" | "storm" | "crowd"
export type Action = "BUY" | "SELL" | "STAY OUT"

export interface Index {
  periods: Period[]
  default: Period
  commit: string
  rules_sha256: string
  data_sha256: string
  /** Only in the made-up data from scripts/sample-data.mjs. */
  sample?: boolean
}

export interface Claim {
  id: number
  claim: string
  passed: boolean | null
  detail: string
}

export interface Summary {
  period: Period
  start: string
  end: string
  fixings: number
  start_balance: number
  end_balance: number
  total_return: Num
  yearly_return: Num
  yearly_volatility: Num
  sharpe: Num
  mean_daily_low: Num
  mean_daily_high: Num
  largest_drawdown: Num
  drawdown_from: string | null
  drawdown_to: string | null
  trades: number
  wins: number
  win_rate: Num
  average_win: Num
  average_loss: Num
  costs: Num
  financing: Num
  target_monthly: number
  months: number
  months_hit: number
  worst_trade_loss: Num
  worst_loss_against_plan: Num
  average_exposure?: Num
  hold_all_exposure?: Num
  half_size_share?: Num
  reading?: string[]
  planned_trade_loss: Num
  stress_trade_loss: Num
  cost_check: { multiple: number; total_return: Num }[]
  claims: Claim[]
}

export interface Equity {
  dates: string[]
  system: Num[]
  hold_all: Num[]
  carry_only: Num[]
  trend_only: Num[]
  drawdown: Num[]
}

export interface Month {
  month: string
  return: Num
  hit: boolean
}

export interface Factor {
  factor: FactorId
  name: string
  question: string
  reason: string
  removal_lift: Num
  removal_low: Num
  removal_high: Num
  removal_p_holm: Num
  fair_share: Num
  alone: Num
  fakes_beaten: Num
  fakes: number
  p_raw: Num
  p_holm: Num
  fake_median: Num
  fake_p95: Num
  best_year?: number
  best_year_share?: Num
  votes_cast: Num
  verdict: string
  next_step?: string
}

export interface Fan {
  low: number[]
  high: number[]
}

/** What the final test can say, fixed from the development years. */
export interface Envelope {
  fans: { years: number[]; no_skill: Fan; on_target: Fan }
  misreadings: {
    world: string
    made_money: number
    cannot_tell: number
    target_ruled_out: number
  }[]
  /** The final path. Null until the final test has run. */
  system: number[] | null
}

/** Dollars. Money that came in is above zero, money paid out is below. */
export interface Bridge {
  price: number
  interest: number
  costs: number
  markup: number
  net: number
}

export interface SafetyRule {
  rule: string
  name: string
  what_it_does: string
  what_it_did: string
  times_used: number
  return_with: Num
  return_without: Num
  effect_low: Num
  effect_high: Num
  word: string
}

export interface Storm {
  from: string
  to: string
  days: number
  gain: number
}

export interface Money {
  label: string
  answer: string
  bridge: Bridge
  factors: {
    answer: string
    rows: ({ factor: FactorId; name: string } & Bridge)[]
    total: Bridge
  }
  system: {
    label: string
    answer: string
    beaten: number
    fakes: number
    real_net: number
    middle_fake: number
  }
  rules: { answer: string; rows: SafetyRule[] }
  storms: {
    answer: string
    total: number
    between: number
    episodes: Storm[]
  }
}

/** How often one factor voted for the trades that were opened. */
export interface Backer {
  factor: FactorId
  had_view: number
  backed: number
  needed: number
  against: number
  with_one_other: number
}

export interface Backers {
  label: string
  trades: number
  enter_votes: number
  rows: Backer[]
}

export interface Lineup {
  factor: FactorId
  dates: string[]
  curves: Num[][]
  real_index: number
  all_fakes: Num[]
}

/** How much of the book is one bet on the dollar. Shares are null when nothing was held. */
export interface Dollar {
  share: Num
  low: Num
  high: Num
  random_share: Num
  random_low: Num
  random_high: Num
  random_tries: number
  random_as_high: Num
  by_count: { positions: number; days: number; share: number }[]
  days_held: number
  all_jump_loss: number
  all_jump_date: string | null
}

export interface Days {
  dates: string[]
  featured: { date: string; currency: string; title: string; note: string }[]
}

export interface DayDecision {
  currency: string
  votes: number[]
  readings: string[]
  net_votes: number
  action: Action
  order: string
  gate: string
  size_limit: string
  weight: Num
  planned_loss: Num
  stress_loss: Num
  sentence: string
  flip: string
  next_20: Num
}

export interface Day {
  equity: Num
  size_factor: Num
  currencies: DayDecision[]
}

export type Year = Record<string, Day>

export interface Story {
  picked: string
  why_picked: string
  id: string
  title: string
  currency: string
  side: "BUY" | "SELL"
  decided: string
  opened: string
  closed: string
  votes: number[]
  readings: string[]
  steps: { title: string; text: string }[]
  bill: { name: string; amount: number }[]
  net_pnl: number
  planned_loss: number
  lesson: string
  /** Prices are dollars for this many units: 100 for the yen, 1 for the others. */
  per: number
  entry: number
  stop: number
  exit: number
  dates: string[]
  prices: Num[]
}

export interface Drill {
  id: string
  title: string
  story: string
  injected: string
  without_control: string
  with_control: string
  caught_by: string
  passed: boolean
}

export interface SchoolClass {
  name: string
  growth: number
  joined: boolean
}

/** One made-up programme. A refused one has a reason instead of a verdict. */
export type Programme = {
  name: string
  effect: number
  classes: SchoolClass[]
} & (
  | {
      verdict: string
      gap: number
      fakes_beaten: number
      p: number
      fakes: number[]
    }
  | { verdict: null; reason: string }
)

export interface Share {
  rate: number
  low: number
  high: number
}

export interface Classroom {
  pupils_per_class: number
  examples: Programme[]
  trap: { worlds: number; by_class: Share; by_pupil: Share }
}

/** Results for every mix of settings, in the order that `knobs` counts them. */
export interface TuningPeriod {
  years: [number, number]
  returns: number[]
  trades: number[]
  falls: number[]
}

export interface Knob {
  setting: string
  values: (number | number[])[]
}

/** What happens to someone who picks the best practice result of a set. */
export interface TuningOutcome {
  mixes: number
  best_practice: number
  its_final: number
  its_place: number
  top_ten_lost: number
  link: number
}

export interface Tuning {
  label: string
  knobs: Knob[]
  /** The number of the mix with our own settings. */
  ours: number
  development: TuningPeriod
  final: TuningPeriod
  outcome: TuningOutcome
  other_sets: ({ name: string } & TuningOutcome)[]
}

/** A yearly average with the range that holds 95% of the redrawn ones. */
export interface YearlyRange {
  yearly: number
  low: number
  high: number
}

/** What is left without one currency, one year or a few trades. */
export interface LeavingOut {
  label: string
  whole: { total_return: number; trades: number } & YearlyRange
  currencies: { currency: string; total_return: number; trades: number }[]
  years: ({ year: number } & YearlyRange)[]
  trades: {
    count: number
    net: number
    /** How many of the best trades add up to the profit. Null after a loss. */
    make_up_profit: number | null
    left_out: number
    without_best: number
    without_worst: number
    without_both: number
  }
}

/** Someone who joined on `date`. `ahead` is when they were ahead for good, null if never. */
export interface Start {
  date: string
  balance: number
  ahead: string | null
  days: number | null
  deepest: number
  deepest_date: string
}

export interface Waiting {
  label: string
  end: string
  end_balance: number
  start_days: number
  never: number
  /** Null when the middle start day never got ahead. */
  middle_days: number | null
  days_below_high: number
  longest_below_high: {
    from: string
    to: string
    days: number
    recovered: boolean
  } | null
  /** The first trading day of each month. */
  starts: Start[]
}

export interface Trade {
  currency: string
  side: "BUY" | "SELL"
  opened: string
  closed: string
  net_pnl: number
  return_on_equity: number
  planned_loss: number
  days: number
  exit_reason: string
}

export interface Entries {
  label: string
  by_trade: Record<
    string,
    Pick<DayDecision, "votes" | "net_votes" | "sentence"> & { decided: string }
  >
}

export interface CallDay {
  date: string
  currency: string
  readings: string[]
  action: Action
  gate: string
  next_20: number
}

export interface CallPool {
  label: string
  seed: number
  ahead: number
  trades: number
  hits: number
  opened: CallDay[]
  stayed: CallDay[]
  refused: CallDay[]
}

export type Positions = Record<string, number>

export interface CrashCase {
  held: Positions
  actual: number
  days: number
  middle: number
  worst: number
  worst_date: string
  worst_positions: Positions
  over: number
}

export interface Crash {
  name: string
  currency: string
  period: Period
  start: string
  end: string
  moves: Record<string, number>
  on: CrashCase
  off: CrashCase
}

export interface Crashes {
  label: string
  threshold: number
  franc_jump: number
  events: Crash[]
}

export interface Limit {
  name: string
  limit: number
  peak: number
  date: string
  used: number
  note: string
}

export interface DollarRun {
  decision: string
  date: string
  before: number
  planned: number
  after: number
  days: number
  closed: string[]
}

export interface Limits {
  dollar_runs?: DollarRun[]
  label: string
  rows: Limit[]
}

/** One wish: the same currency, side and reason, refused at every fixing from first to last. */
export interface RefusedRun {
  currency: string
  side: "BUY" | "SELL"
  reason: "NO_ROOM" | "COOLING_OFF"
  first: string
  last: string
  days: number
  net_votes: number
  next_20: Num
}

export interface Refused {
  label: string
  ahead: number
  no_room: number
  cooling_off: number
  cut_to_fit: number
  runs: RefusedRun[]
}

export interface Delay {
  first: number
  last: number
  total: number
}

export interface Late {
  label: string
  steps: Delay[]
}

/** One team of factors, traded over both periods with the published rules. */
export interface Played {
  total_return: number
  trades: number
  largest_fall: number
}

export interface Team {
  factors: FactorId[]
  development: Played
  final: Played
}

export interface Teams {
  label: string
  /** How many votes on one side it takes to open a trade. */
  votes_needed: number
  teams: Team[]
}

/** One date after which every number was replaced by a random one. */
export interface Cut {
  date: string
  replaced: number
  decisions: number
  decisions_changed: number
  balances: number
  balances_changed: number
  /** Actions after the cut. These should change, or the scramble did nothing. */
  later: number
  later_changed: number
  /** Decisions changed for each planted cheat, in the order of `Peeking.cheats`. */
  cheats_changed: number[]
  /** The scrambled price at each later cut. */
  path: number[]
}

export interface Cheat {
  /** How many fixings early it reads its votes. */
  fixings: number
  /** The most decisions that one cut can change. */
  reach: number
  /** At how many cuts at least one decision changed. */
  caught: number
  development: number
  final: number
}

export interface Peeking {
  label: string
  currency: string
  /** The real price at each cut. */
  prices: number[]
  cuts: Cut[]
  honest: { development: number; final: number }
  cheats: Cheat[]
}

/** One way of trading a bet size: with the loss limits, or without them. */
export interface DrillRun {
  total_return: number
  largest_fall: number
  /** The deepest fall of each month, in the order of `FireDrill.months`. */
  path: number[]
}

export type LossLimit = "daily" | "monthly" | "half" | "pause" | "stop"

export interface Fired {
  limit: LossLimit
  line: number
  dates: string[]
  /** How deep the fall was once everything was closed. Only for a pause or a stop. */
  reached: number[]
}

export interface DrillSize {
  /** How many times our own bets. */
  times: number
  with: DrillRun
  without: DrillRun
  fired: Fired[]
}

export interface FireDrill {
  label: string
  months: string[]
  sizes: DrillSize[]
}

export type RiskRule =
  | "planned"
  | "jump"
  | "position"
  | "exposure"
  | "stop"
  | "cooling"
  | "daily"
  | "monthly"
  | "half"
  | "pause"
  | "retire"

/** One replay, as shares. */
export interface RulesRun {
  total_return: number
  largest_fall: number
  worst_trade: number
  trades: number
}

/** The replay with one rule switched off. */
export interface RuleOff extends RulesRun {
  rule: RiskRule
  /** How many times the rule acted in our own system. */
  acted: number
  /** Every balance stayed the same without it. */
  same: boolean
}

export interface RulesOff {
  label: string
  ours: RulesRun
  rows: RuleOff[]
}

/** A yearly profit that we picked, and the share of redrawn periods whose test noticed it. */
export interface Edge {
  edge: number
  noticed: number
}

export interface Noticing {
  label: string
  periods: number
  draws: number
  years: number
  often: number
  /** The smallest yearly profit that the test notices `often`. */
  needed: number
  target: Edge
  rows: Edge[]
}

/** Dollars, before costs and financing. The range holds 95% of redrawn periods. */
export interface ProfitPart {
  total: number
  low: number
  high: number
}

export interface Choosing {
  label: string
  dollar: ProfitPart
  choosing: ProfitPart
  /** Costs and financing. */
  charges: number
  net: number
  /** Every trade again, with its currency drawn at random. */
  hat: { tries: number; middle: number; as_good: number }
}

/** What four plain currency baskets leave unexplained. Yearly shares, above cash. */
export interface KnownFit {
  /** Share of our ups and downs that the baskets explain. */
  explained: number
  left: number
  low: number
  high: number
  t: number
}

export interface KnownFactors extends KnownFit {
  label: string
  months: number
  ours: number
  baskets: {
    name: "dollar" | "carry" | "momentum" | "value"
    yearly: number
    weight: number
    t: number
  }[]
  daily: KnownFit
  /** Momentum over twelve months, not three. */
  slower_momentum: KnownFit
  /** In fixings. `traded_a_year` is a multiple of the balance, buys and sells together. */
  holding: { middle: number; average: number; traded_a_year: number }
}

export interface WorseFills {
  label: string
  /** The average cost already charged, in hundredths of a percent. */
  charged: number
  traded: number
  rows: { extra: number; total_return: number }[]
  /** The first step without a profit, or null if there never was one to lose. */
  gone_at: number | null
}

/** The largest euro order that was filled, for the order book. */
export interface RealOrder {
  filled: string
  side: "BUY" | "SELL"
  euros: number
  price: number
  dollars: number
  /** For this order alone, in hundredths of a percent and in dollars. */
  charge_bp: number
  charge: number
  /** The largest order in any currency, in dollars. */
  largest_any: number
}

export interface SameMoneyRow {
  name: "system" | "bought" | "sold" | "our_average"
  /** Average share of the balance that is invested. */
  exposure: number
  total_return: number
}

export interface SameMoney {
  label: string
  rows: SameMoneyRow[]
}

export type Mood = "calm" | "usual" | "rough"

export interface YourCurrency {
  code: string
  /** The sudden jump each position is sized to survive. 0.08 is 8%. */
  jump: number
  /** The charge on one order, as a share of its value. */
  cost: number
  /** The normal daily move on calm, usual and rough days. */
  moves: Record<Mood, number>
}

/** The rules a visitor can try on made-up prices, and trades from the real engine to check them. */
export interface YourTrade {
  label: string
  balance: number
  /** Trading days after the decision. */
  days: number
  planned_loss: number
  stress_loss: number
  position_cap: number
  /** The stop line, in normal daily moves. */
  stop_moves: number
  currencies: YourCurrency[]
  checks: {
    currency: string
    side: 1 | -1
    move: number
    path: number[]
    turn: number | null
    size: number
    closed: number
    reason: string
    planned_loss: number
    costs: number
    net: number
  }[]
}

/** One file that the final test wrote, and the fingerprint it had then. */
export interface ReceiptFile {
  /** Relative to `web/public/data/`. */
  path: string
  sha256: string
}

/** The receipt of the final test, copied from final_receipt.json. */
export interface Receipt {
  label: string
  /** The run on GitHub, whose log prints the same fingerprints. */
  run_url: string
  started: string
  finished: string
  /** The commit that the rules and the code were frozen at. */
  commit: string
  system: string
  /** The size of all the files together. */
  bytes: number
  /** The same when zipped, as the next whole megabyte. */
  zipped_under_mb: number
  files: ReceiptFile[]
  /** Files in the receipt that the page does not serve. */
  not_served: string[]
}
