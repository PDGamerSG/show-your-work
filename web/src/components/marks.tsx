import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { Verdict } from "@/lib/lineup"

/** Up for buy, down for sell, an open circle for neither. The shape says it without the colour. */
export function VoteShape({
  value,
  className,
}: {
  value: number
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn("inline-block size-4 shrink-0", className)}
    >
      {value > 0 ? (
        <path d="M8 2 15 14H1Z" fill="currentColor" />
      ) : value < 0 ? (
        <path d="M8 14 1 2H15Z" fill="currentColor" />
      ) : (
        <circle
          cx="8"
          cy="8"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        />
      )}
    </svg>
  )
}

export const actionValue = (action: string) =>
  action === "BUY" ? 1 : action === "SELL" ? -1 : 0

export const actionColour = (value: number) =>
  value > 0 ? "text-for" : value < 0 ? "text-against" : "text-noview"

/** A tick or a cross, as a teacher would draw it. Always next to a word. */
export function PassMark({
  passed,
  className,
}: {
  passed: boolean | null
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        "inline-block size-5 shrink-0",
        passed === null ? "text-noview" : passed ? "text-for" : "text-against",
        className
      )}
    >
      <path
        d={
          passed === null
            ? "M4 10H16"
            : passed
              ? "M3 11 8 16 17 4"
              : "M4 4 16 16M16 4 4 16"
        }
      />
    </svg>
  )
}

const VERDICT_PATHS: Record<Verdict, string> = {
  better: "M3 11 8 16 17 4",
  worse: "M4 7.5H16M4 13H16",
  unsure: "M6 7a4 4 0 1 1 5.5 3.7C10.3 11.2 10 12 10 13M10 17v.01",
}

/** Tick: beat its fakes. Equals sign: same as its fakes. Question mark: can't tell. */
export function VerdictMark({
  kind,
  className,
}: {
  kind: Verdict
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("inline-block size-5 shrink-0", className)}
    >
      <path d={VERDICT_PATHS[kind]} />
    </svg>
  )
}

/** Where a chart puts a mark. */
export interface Point {
  cx?: number
  cy?: number
}

/** What the visitor picked. */
export const Diamond = ({ cx = 0, cy = 0 }: Point) => (
  <path
    d={`M${cx} ${cy - 10}L${cx + 10} ${cy}L${cx} ${cy + 10}L${cx - 10} ${cy}Z`}
    fill="var(--pen)"
    stroke="var(--background)"
    strokeWidth="2"
  />
)

export const Square = ({ cx = 0, cy = 0 }: Point) => (
  <rect
    x={cx - 7}
    y={cy - 7}
    width="14"
    height="14"
    fill="var(--foreground)"
    stroke="var(--background)"
    strokeWidth="2"
  />
)

/** One line of a chart key. The mark is drawn in a box of 24 by 24. */
export function Key({
  mark,
  children,
}: {
  mark: ReactNode
  children: ReactNode
}) {
  return (
    <li className="flex items-center gap-1.5">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0">
        {mark}
      </svg>
      {children}
    </li>
  )
}
