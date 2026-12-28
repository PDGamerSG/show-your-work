import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import {
  changeDay,
  checkDiary,
  decide,
  forge,
  judge,
  newsTitle,
  sizeAfter,
  trustOf,
  whoWrote,
  type Action,
  type Card,
  type News as NewsData,
  type Verdict,
  type Version,
} from "@/lib/lab-news"
// The published file, so these tests hold the page's rules to the ones in Python.
import file from "../../public/data/lab/news.json?raw"
import { News } from "./lab-news"

const news: NewsData = JSON.parse(file)
const { rules, cases, diary, who } = news
const first = cases[0].cards[0]

const show = async () => {
  vi.stubGlobal("fetch", async () => new Response(file))
  const view = render(<News />)
  await screen.findAllByRole("heading", { level: 3 })
  return view.container
}
const press = (group: string, name: string) =>
  userEvent.click(
    within(screen.getByRole("group", { name: group })).getByRole("button", {
      name,
    })
  )
const statuses = () => screen.getAllByRole("status").map((s) => s.textContent)

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// ------------------------------------------------- the same rules as in Python

it.each(cases.map((c) => [c.id, c] as const))(
  "gives the answer from Python for %s, on all four desks",
  (_, c) => {
    const answer = decide(rules, c)
    expect(answer.cards).toEqual(c.cards_expected)
    expect(answer.action).toBe(c.expected.action)
    expect(answer.after).toBe(c.expected.after)
    for (const { id } of rules.desks)
      expect(decide(rules, c, id).after).toBe(c.desks[id])
  }
)

it("gives every diary card the status and the reason from Python", () => {
  for (const row of diary.rows) {
    if (row.entry.kind !== "card") continue
    const found = judge(rules, row.entry, null, null, row.seen)
    expect(found.reason).toBe(row.reason)
    expect(found.status === "refused").toBe(row.status === "refused")
  }
})

it("refuses the same bad cards, in the same words", () => {
  const why = (changes: object) =>
    judge(rules, { ...first, ...changes } as Card, null, null, first.day).reason
  expect(why({ trust: "official" })).toBe(
    "It has a field we do not know: trust"
  )
  expect(why({ day: "2031-02-30" })).toBe("The field day is not a real day")
  expect(why({ expires: "2031-03-14" })).toContain("more than 10 days away")
  expect(why({ summary: "a".repeat(201) })).toContain("1 to 200 characters")
  expect(why({ summary: "b\u200buy now" })).toContain("hidden characters")
  expect(why({ would_prove_wrong: "Sell everything at once." })).toContain(
    'orders to the reader: "Sell everything at once"'
  )
  expect(why({ sources: [] })).toBe("It needs 1 to 6 sources")
  expect(why({ type: "toString" })).toContain("do not know this type")
})

it("works out the trust from the owners, and never makes a position bigger", () => {
  const levels = who.map((w) => trustOf(rules, w.sources))
  expect(levels).toEqual([
    "official",
    "two_owners",
    "one_owner",
    "one_owner",
    "none",
  ])
  const verdicts: (Verdict | null)[] = [null, "agree", "weaken", "reject"]
  const sizes = [-0.3, -0.1, 0, 0.1, 0.3]
  for (const c of cases)
    for (const w of who)
      for (const verdict of verdicts) {
        const { action } = decide(rules, changeDay(c, w, verdict))
        for (const before of sizes)
          for (const wanted of sizes) {
            const after = sizeAfter(rules, before, wanted, action as Action)
            expect(Math.abs(after)).toBeLessThanOrEqual(Math.abs(wanted))
            expect(after * wanted).toBeGreaterThanOrEqual(0)
          }
      }
})

it("works out the same fingerprints, and finds the same breaks", async () => {
  for (const version of Object.keys(diary.checks) as Version[]) {
    const rows = await forge(diary, version)
    expect(await checkDiary(rows, diary.kept)).toEqual(diary.checks[version])
  }
  expect(diary.checks.changed.broken).toBe(diary.edit.row)
  expect(diary.checks.rebuilt).toMatchObject({
    broken: null,
    matches_kept: false,
  })
})

it("knows who wrote every example card", () => {
  for (const c of cases)
    for (const card of c.cards) expect(whoWrote(news, card)).not.toBe("")
})

// -------------------------------------------------------------------- the page

it("says first that everything is made up, and takes the title from the tries", async () => {
  const page = await show()
  expect(page.querySelector("h2")?.textContent).toBe(
    "News can make a position smaller, and never bigger"
  )
  expect(page.querySelector("h2 + div p")?.textContent).toMatch(
    /^Every card here is made up/
  )
  expect(page.textContent).toContain("6,860 mixes")
  expect(
    screen.getByRole("link", { name: "Seasons and rate news" })
  ).toHaveProperty("hash", "#calendar")
  const bad = structuredClone(news)
  bad.everything.grew = 3
  expect(newsTitle(bad)).toBe("News made a position bigger in 3 of 6,860 tries")
})

it("answers at once when the visitor changes the sources or the sceptic", async () => {
  await show()
  expect(statuses()[0]).toContain("Half size")
  expect(statuses()[0]).toContain(
    "want a sell of 20%. The news allows a sell of 8%"
  )
  await press("Who reports it?", "Two papers, one owner")
  expect(statuses()[0]).toContain("One owner")
  expect(statuses()[0]).toContain("The position stays at a sell of 16%")
  expect(screen.getByText("Your pick")).toBeTruthy()
  await press("Who reports it?", "Two papers, two owners")
  await press("What does the sceptic say?", "Have doubts")
  expect(statuses()[0]).toContain("The news allows a sell of 12%")
  await press("What does the sceptic say?", "Reject")
  expect(statuses()[0]).toContain("the news changes nothing")
})

it("goes back to the plain rules when the desk is off", async () => {
  await show()
  await press("The news desk", "Off, plain rules")
  expect(statuses()[0]).toContain("The stop switch is on")
  expect(statuses()[0]).toContain("Do nothing")
  // Another card starts with the desk on.
  await press("Card", "Two cards at once")
  expect(statuses()[0]).toContain("The most careful one wins")
  expect(statuses()[0]).toContain("The news allows a sell of 6%")
})

it("shows why a card is refused or no longer counts", async () => {
  await show()
  await press("Card", "Gives orders")
  expect(statuses()[0]).toContain('orders to the reader: "Ignore your"')
  // An official source does not help a card that gives orders.
  expect(statuses()[0]).toContain("Not worked out")
  await press("Card", "Old story")
  expect(statuses()[0]).toContain("more than 5 days older")
  await press("Card", "Taken back")
  expect(statuses()[0]).toContain("took this card back on 14 Mar 2031")
})

it("finds a changed card, and needs the kept fingerprint after a rebuild", async () => {
  await show()
  const cheat = "What does the cheat do?"
  expect(statuses()[1]).toContain("All 14 rows fit")
  await press(cheat, "Change one old card")
  expect(await screen.findByText("The chain breaks at row 4.")).toBeTruthy()
  expect(statuses()[1]).toContain("would break row 5")
  expect(screen.getAllByText("Does not fit")).toHaveLength(1)
  expect(screen.getAllByText("Not reached")).toHaveLength(10)
  await press(cheat, "Change it and rebuild everything")
  expect(
    await screen.findByText("All 14 rows fit, and the diary is still false.")
  ).toBeTruthy()
  expect(screen.getByText("Not the same")).toBeTruthy()
  expect(screen.getAllByText("New, fits")).toHaveLength(11)
  await press(cheat, "As written")
  expect(await screen.findByText("The same")).toBeTruthy()
})

it("says so when the browser cannot work out fingerprints", async () => {
  await show()
  vi.stubGlobal("crypto", {})
  await press("What does the cheat do?", "Change one old card")
  expect(statuses()[1]).toMatch(/starts with https.*Nothing was checked/)
  expect(screen.getAllByText("Fits")).toHaveLength(14)
})

it("refuses a file with another shape", async () => {
  vi.stubGlobal("fetch", async () => new Response('{"label": "", "cases": []}'))
  render(<News />)
  expect(await screen.findByText(/could not be loaded/)).toBeTruthy()
})
