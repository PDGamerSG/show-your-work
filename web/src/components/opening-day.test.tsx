import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import { OneDay } from "./day"

const decision = (currency: string, action: string) => ({
  currency,
  votes: [-1, -1, 0, 0, 0],
  readings: ["", "", "", "", ""],
  net_votes: -2,
  action,
  order: "none",
  gate: "OK",
  size_limit: "",
  weight: 0,
  planned_loss: 0,
  stress_loss: 0,
  sentence: `${action} the ${currency}. Two say sell.`,
  flip: "",
  next_20: null,
})
const currencies = [decision("AUD", "STAY OUT"), decision("JPY", "SELL")]
const day = { equity: 1, size_factor: 1, currencies }
const story = {
  id: "2020-02-19-JPY",
  title: "",
  currency: "JPY",
  decided: "2020-02-19",
  closed: "2020-03-01",
  steps: [],
  bill: [],
  lesson: "",
  dates: [],
  prices: [],
}
const FILES: Record<string, unknown> = {
  "days.json": {
    dates: ["2020-02-19", "2020-03-18"],
    featured: [
      { date: "2020-03-18", currency: "AUD", title: "Rush", note: "" },
    ],
  },
  "2020.json": { "2020-02-19": day, "2020-03-18": day },
}

const show = (stories: unknown, status = 200) => {
  vi.stubGlobal("fetch", async (url: string) => {
    const name = url.split("/").at(-1)!
    return name === "stories.json"
      ? new Response(JSON.stringify(stories), { status })
      : new Response(JSON.stringify(FILES[name]))
  })
  render(<OneDay period="final" choose={() => {}} onFollow={() => {}} />)
}

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("opens on the day and currency of the first story", async () => {
  show([story])
  expect(await screen.findByText("SELL the JPY.")).toBeTruthy()
  expect(screen.getByLabelText("Date")).toHaveProperty("value", "2020-02-19")
})

it.each([
  ["there are no stories", [], 200],
  ["the stories cannot be read", null, 500],
])(
  "opens on the first day worth a look when %s",
  async (_, stories, status) => {
    show(stories, status)
    expect(await screen.findByText("STAY OUT the AUD.")).toBeTruthy()
    expect(screen.getByLabelText("Date")).toHaveProperty("value", "2020-03-18")
  }
)
