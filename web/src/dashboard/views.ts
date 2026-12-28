import { lazy, type ComponentType } from "react"
import type { Period } from "@/lib/types"

/** What every view gets. Its own settings live in the address, so any screen can be shared. */
export interface ViewProps {
  period: Period
  /** The part of the address after "?", without the period. */
  params: URLSearchParams
  /** Change some of them. `null` removes one. It replaces the address and adds no history. */
  setParams: (changes: Record<string, string | null>) => void
}

export interface View {
  id: string
  name: string
  /** One line under the name: what a visitor can do here. */
  what: string
  /** False for a view that always shows both periods, so the switch is hidden. */
  usesPeriod: boolean
  Screen: ComponentType<ViewProps>
}

/** To add a view: write one file in views/ and add one entry here. Each is loaded when opened. */
export const VIEWS: View[] = [
  {
    id: "overview",
    name: "Overview",
    what: "Walk through the years, one day at a time",
    usesPeriod: true,
    Screen: lazy(() => import("./views/overview")),
  },
  {
    id: "trades",
    name: "Trades",
    what: "Search and sort every trade",
    usesPeriod: true,
    Screen: lazy(() => import("./views/trades")),
  },
  {
    id: "builder",
    name: "Build",
    what: "Make your own rules and test them",
    usesPeriod: false,
    Screen: lazy(() => import("./views/builder")),
  },
  {
    id: "shock",
    name: "Shock",
    what: "Move the prices and see the damage",
    usesPeriod: true,
    Screen: lazy(() => import("./views/shock")),
  },
  {
    id: "mix",
    name: "Mix",
    what: "Combine systems and see if it helps",
    usesPeriod: false,
    Screen: lazy(() => import("./views/mix")),
  },
]
