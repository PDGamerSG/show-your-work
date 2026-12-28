import { Part } from "@/components/section"
import { Await } from "@/components/states"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { load } from "@/lib/data"
import { count, money, signedMoney } from "@/lib/format"
import type { Choosing, Period, ProfitPart } from "@/lib/types"
import { useData } from "@/lib/use-data"

const range = (part: ProfitPart) =>
  `${signedMoney(part.low)} to ${signedMoney(part.high)}`
const clear = (part: ProfitPart) => part.low > 0 || part.high < 0

/** The profit in two parts: which way the dollar went, and which currencies we held. */
export function ChoosingWell({ period }: { period: Period }) {
  const data = useData(`choosing/${period}`, async () => {
    const [ours, practice] = await Promise.all([
      load.choosing(period),
      load.choosing("development"),
    ])
    return { ours, practice }
  })
  return (
    <Part title="Did it choose the right currencies?">
      <Await from={data} what="the two parts of the profit" height={[721, 435]}>
        {({ ours, practice }) => (
          <>
            <p className="max-w-[42rem]">{verdict(ours)}</p>
            <Split c={ours} />
            <p className="mt-5 max-w-[42rem]">
              We checked it a second way. We kept the dates, the side and the
              dollars of every trade, and drew its currency from a hat.{" "}
              <strong>
                {count(ours.hat.as_good)} of {count(ours.hat.tries)} hats did at
                least as well as our own choices.
              </strong>
            </p>
            {period === "final" && clear(ours.dollar) && (
              <p className="mt-3 max-w-[42rem]">
                That does not prove we can time the dollar. In practice the same
                part made only {money(practice.dollar.total)}, and we split the
                profit after we knew the result.
              </p>
            )}
          </>
        )}
      </Await>
    </Part>
  )
}

function verdict({ dollar, choosing }: Choosing): string {
  const start =
    "Every trade is a bet on the dollar and a choice of one currency."
  if (choosing.low > 0) return `${start} Here the choice of currency helped.`
  if (choosing.high < 0) return `${start} Here the choice of currency hurt.`
  if (dollar.low > 0)
    return `${start} The profit came from the dollar. We found no sign that we choose currencies well.`
  return `${start} Neither part is clearly above or below zero.`
}

function Split({ c }: { c: Choosing }) {
  const rows: [string, number, string][] = [
    ["The dollar going up or down", c.dollar.total, range(c.dollar)],
    ["Choosing these currencies", c.choosing.total, range(c.choosing)],
    ["Costs and financing", -c.charges, ""],
    ["Result", c.net, ""],
  ]
  return (
    <Table className="mt-4 max-w-3xl">
      <TableCaption className="text-left">
        The dollar part spreads the same money evenly over all nine currencies.
        Choosing is what is left. The range holds 95% of redrawn periods.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">Where it came from</TableHead>
          <TableHead className="text-right">Profit</TableHead>
          <TableHead className="text-right max-sm:hidden">
            Likely range
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, value, likely]) => (
          <TableRow key={name}>
            <TableHead
              scope="row"
              className={
                name === "Result" ? "pl-0 font-bold" : "pl-0 font-normal"
              }
            >
              {name}
              {likely && (
                <span className="block text-sm text-muted-foreground sm:hidden">
                  {likely}
                </span>
              )}
            </TableHead>
            <TableCell className="py-2 text-right font-mono whitespace-nowrap">
              {signedMoney(value)}
            </TableCell>
            <TableCell className="py-2 text-right font-mono whitespace-nowrap text-muted-foreground max-sm:hidden">
              {likely}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
