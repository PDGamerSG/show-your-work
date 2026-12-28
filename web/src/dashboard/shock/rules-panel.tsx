import { PassMark } from "@/components/marks"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { signedPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { LimitName, ShockFile } from "./data"
import type { Step } from "./sums"
import {
  LIMIT_NAMES,
  limitEffect,
  ordersOf,
  pastText,
  plainPercent,
} from "./words"

const LIMITS: [LimitName, keyof Step["down"]][] = [
  ["daily", "day"],
  ["monthly", "month"],
  ["halve", "peak"],
  ["flat", "peak"],
  ["retire", "peak"],
]

function Down({ value, reached }: { value: number; reached: boolean }) {
  return (
    <TableCell
      className={cn(
        "px-0 py-1.5 text-right tabular-nums",
        reached && "font-semibold text-against"
      )}
    >
      {reached && (
        <>
          <PassMark passed={false} className="mr-1 size-3 align-baseline" />
          <span className="sr-only">Reached, </span>
        </>
      )}
      {signedPercent(value, 1)}
    </TableCell>
  )
}

export function LossLimits({
  file,
  steps,
}: {
  file: ShockFile
  steps: [Step, Step]
}) {
  return (
    <section aria-labelledby="limits">
      <h2 id="limits" className="text-lg leading-6">
        Loss limits
      </h2>
      <Table
        aria-label="Loss limits after each fixing"
        className="mt-2 table-fixed text-base leading-5"
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="h-8 px-0 text-sm">
              Limit
            </TableHead>
            <TableHead scope="col" className="h-8 w-20 px-0 text-right text-sm">
              First
            </TableHead>
            <TableHead scope="col" className="h-8 w-20 px-0 text-right text-sm">
              Second
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {LIMITS.map(([name, down]) => (
            <TableRow key={name}>
              <TableHead
                scope="row"
                className="h-auto px-0 py-1.5 font-medium whitespace-normal"
              >
                {LIMIT_NAMES[name]}: {plainPercent(file.limits[name])}
                <span className="block text-sm leading-4.5 font-normal text-muted-foreground">
                  {limitEffect(name, file)}
                </span>
              </TableHead>
              {steps.map((step, i) => (
                <Down
                  key={i}
                  value={step.down[down]}
                  reached={step.reached[name]}
                />
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}

export function NextOrders({
  file,
  steps,
}: {
  file: ShockFile
  steps: [Step, Step]
}) {
  return (
    <section aria-labelledby="orders">
      <h2 id="orders" className="text-lg leading-6">
        What the rules do next
      </h2>
      <ol className="mt-2 split:min-h-60">
        {steps.map((step, i) => (
          <li key={i} className="border-t border-border py-2.5">
            <p className="text-sm leading-5 text-muted-foreground">
              {i ? "At the second fixing" : "At the next fixing"}:{" "}
              {pastText(step)}
            </p>
            {ordersOf(step, file).map((order) => (
              <p key={order} className="text-base leading-5.5">
                {order}
              </p>
            ))}
          </li>
        ))}
      </ol>
      <p className="border-t border-border pt-2.5 text-sm leading-5 text-muted-foreground">
        Each order fills one fixing later. We keep the votes of the chosen day.
        In life a large move can change them too.
      </p>
    </section>
  )
}
