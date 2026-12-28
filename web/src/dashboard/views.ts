import type { ComponentType } from "react"
import { part } from "@/lib/ready"
import type { Period } from "@/lib/types"

/** What every view gets. Its own settings live in the address, so any screen can be shared. */
export interface ViewProps {
  period: Period
  /** The part of the address after "?", without the period. */
  params: URLSearchParams
  /** Change some of them. `null` removes one. It replaces the address and adds no history. */
  setParams: (changes: Record<string, string | null>) => void
}

interface Entry {
  id: string
  name: string
  /** One line under the name: what a visitor can do here. */
  what: string
  /** False for a view that always shows both periods, so the switch is hidden. */
  usesPeriod: boolean
  /** True for a view that draws its own title and fills the width. */
  whole?: boolean
  load: () => Promise<{ default: ComponentType<ViewProps> }>
}

export interface View extends Entry {
  Screen: ComponentType<ViewProps>
}

/** To add a view: write one file in views/ and add one entry here. Each is loaded ahead of its click. */
const ENTRIES: Entry[] = [
  {
    id: "overview",
    name: "Overview",
    what: "Walk through the years, one day at a time",
    usesPeriod: true,
    load: () => import("./views/overview"),
  },
  {
    id: "trades",
    name: "Trades",
    what: "Search and sort every trade",
    usesPeriod: true,
    load: () => import("./views/trades"),
  },
  {
    id: "builder",
    name: "Build",
    what: "Make your own rules and test them",
    usesPeriod: false,
    load: () => import("./views/builder"),
  },
  {
    id: "shock",
    name: "Shock",
    what: "Move the prices and see the damage",
    usesPeriod: true,
    load: () => import("./views/shock"),
  },
  {
    id: "mix",
    name: "Mix",
    what: "Combine systems and see if it helps",
    usesPeriod: false,
    load: () => import("./views/mix"),
  },
  {
    id: "exchange",
    name: "Practice exchange",
    what: "Trade with fake money",
    usesPeriod: false,
    whole: true,
    load: () => import("@/exchange/app"),
  },
  {
    id: "guide",
    name: "Start here",
    what: "New here? What each section does",
    usesPeriod: false,
    load: () => import("./views/guide"),
  },
]

export const VIEWS: View[] = ENTRIES.map((entry) => ({
  ...entry,
  ...part(entry.load),
}))

/** The guide explains the tools and the test, so the menu puts it above both. */
export const GUIDE = VIEWS.find((v) => v.id === "guide")!
export const TOOLS = VIEWS.filter((v) => v !== GUIDE)
