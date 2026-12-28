import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import App from "./App"
import { CHAPTERS, chapterOf, placeIn } from "@/lib/chapters"
import { forgetAll } from "@/lib/data"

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
  history.replaceState(null, "", "/")
})

const goTo = (hash: string) => {
  window.location.hash = hash
  fireEvent(window, new HashChangeEvent("hashchange"))
}

it("finds the chapter of a section, a shared day and an unknown address", () => {
  expect(chapterOf("tuning").id).toBe("result")
  expect(chapterOf(placeIn("#day=2020-02-19-JPY&period=final")).id).toBe(
    "decisions"
  )
  expect(chapterOf("nonsense")).toBe(CHAPTERS[0])
})

it("opens with the first chapter and reads nothing for the others", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  expect(asked.some((url) => url.includes("lineup.json"))).toBe(true)
  expect(asked.some((url) => url.includes("tuning.json"))).toBe(false)
})

it("has every section it lists, in the chapter that lists it", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  for (const chapter of CHAPTERS) {
    goTo(chapter.id)
    for (const [id] of chapter.sections) {
      const section = document.getElementById(id)
      expect(section, id).toBeTruthy()
      expect(section!.style.display, id).not.toBe("none")
    }
  }
})

it("opens the right chapter for a link to a section", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  goTo("tuning")
  expect(
    screen.getByRole("link", { name: "Results" }).getAttribute("aria-current")
  ).toBe("true")
  expect(screen.queryByText(/factors vote to BUY/)).toBeNull()
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
})

it("keeps a side story closed until it is opened or linked to", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  goTo("risks")
  const inside = (id: string) => within(document.getElementById(id)!)
  fireEvent.click(
    inside("drills").getByRole("button", { name: "Open this part" })
  )
  expect(inside("drills").queryByText("Open this part")).toBeNull()
  expect(inside("waiting").getByText("Open this part")).toBeTruthy()
  goTo("waiting")
  expect(inside("waiting").queryByText("Open this part")).toBeNull()
})

it("changes the years for the whole page", async () => {
  render(<App />)
  fireEvent.click(
    await screen.findByRole("button", { name: "Show practice instead" })
  )
  expect(screen.getByText(/Showing: Practice/)).toBeTruthy()
})

it("walks through seven section addresses by keyboard, then leaves focus in the book", async () => {
  const user = userEvent.setup()
  render(<App />)
  const start = await screen.findByRole("link", {
    name: "Take the one-minute tour",
  })
  start.focus()
  await user.keyboard("{Enter}")
  const tour = screen.getByRole("navigation", { name: "One-minute tour" })
  const button = (name: string) => within(tour).getByRole("button", { name })
  expect(document.activeElement).toBe(button("Next"))
  expect(button("Back").hasAttribute("disabled")).toBe(true)
  const stops = [
    "day",
    "factors",
    "lineup",
    "results",
    "tuning",
    "peek",
    "risk",
  ]
  for (const [i, id] of stops.entries()) {
    if (i) await user.keyboard("{Enter}")
    expect(location.hash).toBe("#" + id)
    expect(document.querySelector("header")?.id).toBe(chapterOf(id).id)
    expect(within(tour).getByRole("status").textContent).toContain(
      `${i + 1} of 7`
    )
  }
  expect(within(tour).queryByRole("button", { name: "Next" })).toBeNull()
  expect(document.activeElement).toBe(button("Finish"))
  await user.click(button("Back"))
  expect(location.hash).toBe("#peek")
  await user.keyboard("{Escape}")
  expect(tour.isConnected).toBe(false)
  expect(document.activeElement?.id).toBe("peek-title")
  expect(location.hash).toBe("#peek")
})

it("lets a reader leave the tour with Close or a normal section link", async () => {
  const user = userEvent.setup()
  render(<App />)
  const start = () =>
    screen.findByRole("link", { name: "Take the one-minute tour" })
  await user.click(await start())
  const bar = () =>
    screen.queryByRole("navigation", { name: "One-minute tour" })
  await user.click(within(bar()!).getByRole("button", { name: "Close" }))
  expect(bar()).toBeNull()
  expect(location.hash).toBe("#day")
  goTo("home")
  await user.click(await start())
  expect(bar()).toBeTruthy()
  goTo("money")
  expect(bar()).toBeNull()
  expect(document.querySelector("header")?.id).toBe("result")
})

it("leads from the homepage to every chapter, and back", async () => {
  render(<App />)
  await screen.findByText(/factors vote to BUY/)
  const ways = screen.getByRole("navigation", { name: /Check for yourself/ })
  for (const chapter of CHAPTERS.slice(1)) {
    const link = within(ways).getByRole("link", {
      name: new RegExp(chapter.name),
    })
    expect(link.getAttribute("href")).toBe(`#${chapter.id}`)
  }
  goTo("result")
  expect(document.querySelector("header")?.id).toBe("result")
  const brand = screen.getByRole("link", { name: "TradeMaster" })
  goTo(brand.getAttribute("href")!.slice(1))
  expect(document.querySelector("header")?.id).toBe("home")
})
