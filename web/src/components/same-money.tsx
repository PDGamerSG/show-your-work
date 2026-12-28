import { Part } from "@/components/section"
import { Await } from "@/components/states"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, percent, signedPercent } from "@/lib/format"
import type { Period, SameMoney as Facts, Summary } from "@/lib/types"
import { useData } from "@/lib/use-data"
import { cn } from "@/lib/utils"

const NAMES: Record<Facts["rows"][number]["name"], [string, string]> = {
  system: ["This system", "Five factors and the risk check"],
  bought: ["All nine bought", "Equal parts, only as much as we held"],
  sold: ["All nine sold", "Equal parts, only as much as we held"],
  our_average: [
    "Our average, held still",
    "No timing, only our usual position",
  ],
}

/** "below all three", "above all three", or how many of them it beat. */
function place({ rows: [system, ...choices] }: Facts): string {
  const beaten = choices.filter(
    (row) => system.total_return > row.total_return
  ).length
  const all = choices.length === 3 ? "all three" : `all ${choices.length}`
  if (beaten === 0) return `below ${all}`
  if (beaten === choices.length) return `above ${all}`
  return `above ${beaten} of the ${choices.length}`
}

export function SameMoney({
  period,
  summary,
}: {
  period: Period
  summary: Summary | null
}) {
  // Always both periods, so that nobody sees the good years without the bad ones.
  const practice = useData("same-money/development", () =>
    load.sameMoney("development")
  )
  const final = useData("same-money/final", () => load.sameMoney("final"))
  const money = useData(`money/${period}`, () => load.money(period))
  const more =
    summary &&
    (summary.hold_all_exposure ?? 0) / (summary.average_exposure ?? 0)
  return (
    <Part title="The same amount invested, without skill">
      <p className="max-w-[42rem]">
        {more && Number.isFinite(more)
          ? `In these years "Hold all nine" held ${more.toFixed(1)} times as much as our system. `
          : ""}
        Here each choice holds a steady share of its balance, taken from our own
        average.
      </p>
      <Await from={practice} what="the practice years" height={280}>
        {(before) => (
          <Await from={final} what="the final test" height={280}>
            {(after) => <Compared before={before} after={after} />}
          </Await>
        )}
      </Await>
      {money.status === "ready" && (
        <p className="mt-3 max-w-[42rem]">
          Our {count(money.data.system.fakes)} fakes ask a harder version of
          this question. They keep our votes and move them to the wrong dates.{" "}
          <a href="#money">See how the real dates did</a>.
        </p>
      )}
    </Part>
  )
}

function Compared({ before, after }: { before: Facts; after: Facts }) {
  const [ours, still] = ["system", "our_average"].map((name) =>
    [before, after].map((d) =>
      percent(d.rows.find((row) => row.name === name)?.exposure, 0)
    )
  )
  return (
    <>
      <p className="mt-3 max-w-[42rem]">
        <strong>
          In practice our system ended {place(before)}. In the final test it
          ended {place(after)}.
        </strong>{" "}
        {place(before) !== place(after) &&
          "The two periods disagree, so this does not show skill."}
      </p>
      <Table className="mt-4 max-w-3xl table-fixed">
        <caption className="sr-only">
          Total return with the same amount invested, in both periods
        </caption>
        <TableHeader>
          <TableRow className="border-foreground/40">
            <TableHead className="w-[52%] pl-0">Total return</TableHead>
            <TableHead className="px-0 text-right">Practice</TableHead>
            <TableHead className="px-0 text-right">Final test</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {before.rows.map((row, i) => {
            const [name, about] = NAMES[row.name]
            const strong = row.name === "system" && "font-bold"
            return (
              <TableRow key={row.name}>
                <TableHead
                  scope="row"
                  className="py-2 pr-3 pl-0 leading-6 whitespace-normal"
                >
                  <span className={cn(strong)}>{name}</span>
                  <span className="block font-normal text-muted-foreground">
                    {about}
                  </span>
                </TableHead>
                {[row, after.rows[i]].map((r, j) => (
                  <TableCell
                    key={j}
                    className={cn(
                      "px-0 py-2 text-right align-middle font-mono",
                      strong
                    )}
                  >
                    {signedPercent(r?.total_return)}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <p className="mt-3 max-w-[42rem] text-base leading-6 text-muted-foreground">
        On average {ours[0]} of the balance was invested in practice and{" "}
        {ours[1]} in the final test. The last line holds less, {still[0]} and{" "}
        {still[1]}, because our buys and sells cancel out over the years. All
        pay our rates for interest, financing and trading. {after.label}
      </p>
    </>
  )
}
