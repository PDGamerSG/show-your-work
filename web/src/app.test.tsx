import { cleanup, fireEvent, render, screen } from "@testing-library/react"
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
  window.location.hash = ""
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
  await screen.findByText(/Five simple rules/)
  expect(asked.some((url) => url.includes("lineup.json"))).toBe(true)
  expect(asked.some((url) => url.includes("tuning.json"))).toBe(false)
})

it("has every section it lists, in the chapter that lists it", async () => {
  render(<App />)
  await screen.findByText(/Five simple rules/)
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
  await screen.findByText(/Five simple rules/)
  goTo("tuning")
  expect(
    screen.getByRole("link", { name: "Results" }).getAttribute("aria-current")
  ).toBe("true")
  expect(screen.queryByText(/Five simple rules/)).toBeNull()
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
})

it("changes the years for the whole page", async () => {
  render(<App />)
  fireEvent.click(
    await screen.findByRole("button", { name: "Show practice instead" })
  )
  expect(screen.getByText(/Showing: Practice/)).toBeTruthy()
})
