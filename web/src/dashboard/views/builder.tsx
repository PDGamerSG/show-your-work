import { useEffect, useMemo } from "react"
import { Await } from "@/components/states"
import { useData } from "@/lib/use-data"
import {
  CostsAndCurrencies,
  Decision,
  Risk,
  Signals,
  Starts,
} from "../builder/controls"
import { Desk } from "../builder/desk"
import { FinalYears } from "../builder/final-years"
import { loadPack, type Pack } from "../builder/pack"
import { Result } from "../builder/result"
import { countTry, useSession } from "../builder/session"
import {
  complete,
  keyOf,
  readAsked,
  readSettings,
  toParams,
  type Settings,
} from "../builder/settings"
import { StatusBar } from "../builder/status-bar"
import { Tries } from "../builder/tries"
import { useSettled } from "../builder/use-settled"
import { describe } from "../builder/words"
import type { ViewProps } from "../views"

/** A system runs, and counts, after the settings have stood still for this long. */
const SETTLE_MS = 450

export default function View(props: ViewProps) {
  const pack = useData("lab/pack", loadPack)
  return (
    <Await from={pack} what="22 years of prices" height={[3400, 1900]}>
      {(p) => <Builder pack={p} {...props} />}
    </Await>
  )
}

function Builder({ pack, params, setParams }: ViewProps & { pack: Pack }) {
  const desk = useMemo(() => new Desk(pack), [pack])
  const read = (from: URLSearchParams) =>
    readAsked(from, pack.ours, pack.currencies)
  const asked = read(params)
  const s = complete(pack.ours, asked)
  const key = keyOf(s, pack.ours)
  const settled = useSettled(key, SETTLE_MS)
  const waiting = settled !== key

  const { shown, yours, ours } = useMemo(() => {
    const shown = readSettings(
      new URLSearchParams(settled),
      pack.ours,
      pack.currencies
    )
    return {
      shown,
      yours: desk.test(shown, "development"),
      ours: desk.test(pack.ours, "development"),
    }
  }, [desk, pack, settled])
  const name = describe(shown, pack)

  const session = useSession()
  useEffect(() => countTry(settled, yours.facts), [settled, yours])

  // Keep a control that gets the focus clear of the bars at the top and the bottom.
  useEffect(() => {
    const { style } = document.documentElement
    const before = [style.scrollPaddingTop, style.scrollPaddingBottom]
    style.scrollPaddingTop = "7.5rem"
    style.scrollPaddingBottom = "6rem"
    return () => {
      ;[style.scrollPaddingTop, style.scrollPaddingBottom] = before
    }
  }, [])

  const change = (changes: Partial<Settings>) =>
    setParams(toParams({ ...asked, ...changes }, pack.ours))
  const open = (key: string) => change(read(new URLSearchParams(key)))
  const controls = { s, pack, change }
  const [first, stop] = pack.periods.development

  return (
    <>
      {/* On a phone: the result, then the controls, then the tries. */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border split:grid-cols-[22rem_1fr] split:grid-rows-[auto_auto_auto_1fr] split:[&>*]:col-start-2">
        <Result {...{ desk, name, yours, ours, waiting }} s={shown} />
        <div className="grid min-w-0 gap-px split:col-start-1! split:row-span-4 split:row-start-1 split:grid-rows-[auto_1fr]">
          <Starts {...controls} />
          <Signals {...controls} />
        </div>
        <div className="grid min-w-0 gap-px split:grid-cols-2 roomy:grid-cols-3">
          <Decision {...controls} asked={asked} />
          <Risk {...controls} />
          <CostsAndCurrencies {...controls} />
        </div>
        <Tries session={session} pack={pack} current={settled} onOpen={open} />
        <FinalYears
          desk={desk}
          session={session}
          current={settled}
          name={name}
          canLock={yours.facts.trades > 0 && !waiting}
        />
      </div>
      <p className="py-4 text-base leading-5.5 text-muted-foreground">
        {pack.label} Your settings are in the address of this page, so you can
        share them. An address does not show how many tries came before it. A
        good result here is not a reason to trade.
      </p>
      <StatusBar
        facts={yours.facts}
        session={session}
        days={stop - first}
        waiting={waiting}
      />
    </>
  )
}
