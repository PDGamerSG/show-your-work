import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { CHAPTERS, chapterOf, placeIn } from "@/lib/chapters"
import { forgetAll } from "@/lib/data"
import { Dashboard } from "./app"
import { PARTS } from "./chapters"
import { TOOLS } from "./views"

// The first load of a screen may be slow, and it is not what these tests check.
beforeAll(async () => {
  await Promise.all([
    ...Object.values(PARTS).map((part) => part.load()),
    import("./views/trades"),
  ])
}, 60_000)

const asked: string[] = []

beforeEach(() => {
  asked.length = 0
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url)
    return url.endsWith("index.json")
      ? new Response('{"periods":["development","final"],"default":"final"}')
      : new Response("", { status: 404 })
  })
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})
afterEach(() => {
  cleanup()
  forgetAll()
  vi.unstubAllGlobals()
  history.replaceState(null, "", "/dashboard/")
})

const goTo = (hash: string) => {
  window.location.hash = hash
  fireEvent(window, new HashChangeEvent("hashchange"))
}

const open = async (hash: string) => {
  history.replaceState(null, "", hash)
  render(<Dashboard />)
  await screen.findByRole("navigation", { name: "Dashboard" })
}
const menu = () => within(screen.getByRole("navigation", { name: "Dashboard" }))
const pageId = () => document.querySelector("main header")?.id
const section = (id: string) =>
  waitFor(() => {
    const found = document.getElementById(id)
    expect(found, id).toBeTruthy()
    return found!
  })

it("finds the chapter of a section, a shared day and an unknown address", () => {
  expect(chapterOf("tuning")?.id).toBe("result")
  expect(chapterOf(placeIn("#day=2020-02-19-JPY&period=final"))?.id).toBe(
    "decisions"
  )
  expect(chapterOf("nonsense")).toBeUndefined()
})

it("lists every tool, every part of the test and the exchange in one menu", async () => {
  await open("#/trades?period=development")
  const links = menu()
    .getAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")])
  expect(links).toEqual([
    ["Start here", "#/guide?period=development"],
    ...TOOLS.map((v) => [
      v.name,
      v.id === "exchange" ? "#/exchange" : `#/${v.id}?period=development`,
    ]),
    ...CHAPTERS.map((c) => [c.name, `#${c.id}`]),
  ])
  expect(
    menu().getByRole("link", { name: "Trades" }).getAttribute("aria-current")
  ).toBe("page")
})

it("has every section it lists, in the chapter that lists it", async () => {
  await open("#five")
  await section("team")
  for (const chapter of CHAPTERS) {
    goTo(chapter.id)
    for (const [id] of chapter.sections) {
      expect((await section(id)).style.display, id).not.toBe("none")
      if (chapter.sections.length > 1)
        expect(
          menu()
            .getAllByRole("link")
            .some((a) => a.getAttribute("href") === `#${id}`),
          id
        ).toBe(true)
    }
  }
})

it("opens the right chapter for a link to a section, and reads nothing for the others", async () => {
  await open("#tuning")
  await section("tuning")
  expect(pageId()).toBe("result")
  expect(
    menu().getByRole("link", { name: "Results" }).getAttribute("aria-current")
  ).toBe("page")
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
  await waitFor(() =>
    expect(asked.some((url) => url.includes("tuning.json"))).toBe(true)
  )
  expect(asked.some((url) => url.includes("lineup.json"))).toBe(false)
})

it("keeps a side story closed until it is opened or linked to", async () => {
  await open("#risks")
  await section("drills")
  const inside = (id: string) => within(document.getElementById(id)!)
  fireEvent.click(
    inside("drills").getByRole("button", { name: "Open this part" })
  )
  expect(inside("drills").queryByText("Open this part")).toBeNull()
  expect(inside("waiting").getByText("Open this part")).toBeTruthy()
  goTo("waiting")
  expect(inside("waiting").queryByText("Open this part")).toBeNull()
})

it("keeps the chosen years between the parts of the test and the tools", async () => {
  await open("#results")
  await section("results")
  const years = () => within(screen.getByRole("group", { name: "Years" }))
  const chosen = () =>
    years()
      .getAllByRole("button")
      .find((b) => b.getAttribute("aria-pressed") === "true")
      ?.textContent?.trim()
  expect(chosen()).toBe("Final test")
  fireEvent.click(years().getByRole("button", { name: /Practice/ }))
  expect(chosen()).toBe("Practice")
  const trades = menu().getByRole("link", { name: "Trades" })
  expect(trades.getAttribute("href")).toBe("#/trades?period=development")
  goTo(trades.getAttribute("href")!)
  expect(pageId()).toBe("trades")
  expect(chosen()).toBe("Practice")
  goTo("/trades?period=final")
  goTo("risks")
  expect(chosen()).toBe("Final test")
  goTo("lab")
  expect(screen.queryByRole("group", { name: "Years" })).toBeNull()
})

it("keeps the settings of a tool when the years change, but not its day", async () => {
  await open("#/shock?day=2020-03-13&shock=EUR&period=final")
  const years = within(screen.getByRole("group", { name: "Years" }))
  fireEvent.click(years.getByRole("button", { name: /Practice/ }))
  expect(location.hash).toBe("#/shock?shock=EUR&period=development")
})

it("walks through seven section addresses by keyboard, then leaves focus in the section", async () => {
  const user = userEvent.setup()
  await open("#tour")
  await section("factors")
  const tour = screen.getByRole("navigation", { name: "One-minute tour" })
  const button = (name: string) => within(tour).getByRole("button", { name })
  expect(document.activeElement).toBe(button("Next"))
  expect(button("Back").hasAttribute("disabled")).toBe(true)
  const stops = [
    "factors",
    "lineup",
    "day",
    "results",
    "tuning",
    "risk",
    "peek",
  ]
  for (const [i, id] of stops.entries()) {
    if (i) {
      await user.keyboard("{Enter}")
      expect(location.hash).toBe("#" + id)
    }
    expect(pageId()).toBe(chapterOf(id)!.id)
    expect(within(tour).getByRole("status").textContent).toContain(
      `${i + 1} of 7`
    )
  }
  expect(within(tour).queryByRole("button", { name: "Next" })).toBeNull()
  expect(document.activeElement).toBe(button("Finish"))
  await user.click(button("Back"))
  expect(location.hash).toBe("#risk")
  await user.keyboard("{Escape}")
  expect(tour.isConnected).toBe(false)
  expect(document.activeElement?.id).toBe("risk-title")
  expect(location.hash).toBe("#risk")
})

it("lets a reader leave the tour with Close or a normal section link", async () => {
  const user = userEvent.setup()
  await open("#tour")
  const bar = () =>
    screen.queryByRole("navigation", { name: "One-minute tour" })
  await user.click(within(bar()!).getByRole("button", { name: "Close" }))
  expect(bar()).toBeNull()
  expect(location.hash).toBe("#factors")
  goTo("tour")
  expect(bar()).toBeTruthy()
  goTo("money")
  expect(bar()).toBeNull()
  expect(pageId()).toBe("result")
})
