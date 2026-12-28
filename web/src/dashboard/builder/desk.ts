import type { Period } from "@/lib/types"
import { run, type Run } from "./engine"
import { factsOf, type Facts } from "./facts"
import { openMarket, type Market, type Pack } from "./pack"
import { prepare, type Prepared } from "./prepare"
import type { Settings } from "./settings"
import { VoteDesk } from "./votes"

export interface Tested {
  run: Run
  facts: Facts
}

/** Everything that is needed to trade any settings on either period. */
export class Desk {
  readonly pack: Pack
  readonly market: Market
  private readonly prepared: Prepared
  private readonly votes: VoteDesk

  constructor(pack: Pack) {
    this.pack = pack
    this.market = openMarket(pack)
    this.prepared = prepare(this.market, pack.rules)
    this.votes = new VoteDesk(this.market, pack.rules, pack.currencies)
  }

  test(settings: Settings, period: Period): Tested {
    return this.trade(this.votes.net(settings), settings, period)
  }

  /** Trade any votes with the sizes, costs and limits of these settings. */
  trade(net: Int8Array, settings: Settings, period: Period): Tested {
    const { market, prepared, pack } = this
    const rows = pack.periods[period]
    const result = run(market, prepared, pack.rules, net, settings, rows)
    return { run: result, facts: factsOf(result, market, pack.rules) }
  }

  net(settings: Settings) {
    return this.votes.net(settings)
  }
}
