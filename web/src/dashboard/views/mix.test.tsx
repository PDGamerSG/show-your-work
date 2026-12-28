import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { forgetAll } from "@/lib/data"
import file from "../../../public/data/lab/mix.json?raw"
import { useRoute } from "../route"
import View from "./mix"

function Page() {
  const { params, setParams } = useRoute()
  return <View period="final" params={params} setParams={setParams} />
}

const show = async (query = "", body = file) => {
  window.history.replaceState(null, "", `#/mix?${query}`)
  vi.stubGlobal("fetch", async () => new Response(body))
  return render(<Page />)
}
const ready = () => screen.findByRole("heading", { name: "Parts" })
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }))
const said = () => screen.getByRole("status").textContent
const slider = (name: string) =>
  screen.getByRole<HTMLInputElement>("slider", { name: `Part in ${name}` })
const total = () =>
  screen
    .getAllByRole<HTMLInputElement>("slider")
    .reduce((sum, s) => sum + parseFloat(s.getAttribute("aria-valuetext")!), 0)

beforeEach(forgetAll)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("opens on the best split and shows both periods", async () => {
  await show()
  await ready()
  expect(said()).toBe(
    "Best split. It made 5.7% in practice, with a largest fall of 5.4%. It lost 8.3% in the final test, with a largest fall of 11.1%."
  )
  const final = screen.getByRole("table", { name: /^Final test/ })
  expect(within(final).getByRole("row", { name: /^Return/ }).textContent).toBe(
    "Return−8.3%+12.4%−7.8%"
  )
})

it("picks a way from the buttons and from the table", async () => {
  await show()
  await ready()
  await userEvent.click(
    screen.getAllByRole("button", { name: "Our system alone" })[0]
  )
  expect(said()).toContain("lost 7.3% in practice")
  expect(window.location.hash).toContain("way=ours")
  await userEvent.click(screen.getAllByRole("button", { name: "Best one" })[1])
  expect(said()).toContain("lost 20.2% in the final test")
  await press("Each January")
  expect(window.location.hash).toContain("fit=yearly")
  expect(said()).toContain("lost 4.0% in the final test")
  await userEvent.selectOptions(screen.getByLabelText("In"), "2005")
  expect(slider("Our system").getAttribute("aria-valuetext")).toBe("7.1%")
})

it("changes one part, keeps 100%, and puts it in the address", async () => {
  await show("parts=ours.50-average.30-cash.20")
  await ready()
  fireEvent.change(slider("Our system"), { target: { value: "100" } })
  expect(slider("Average").value).toBe("0")
  // Back again: the others get what they had.
  fireEvent.change(slider("Our system"), { target: { value: "50" } })
  expect([slider("Average").value, slider("Cash").value]).toEqual(["30", "20"])
  await press("More in Dips")
  expect(slider("Dips").value).toBe("5")
  expect(total()).toBe(100)
  await waitFor(() => expect(window.location.hash).toContain("dips.5"))
  expect(slider("Dips").value).toBe("5")
  expect(said()).toContain("Your mix")
  await press("Less in Dips")
  expect([slider("Our system").value, slider("Average").value]).toEqual([
    "50",
    "30",
  ])
})

it("keeps a change that is still waiting when another setting changes", async () => {
  await show("way=ours")
  await ready()
  fireEvent.change(slider("Our system"), { target: { value: "60" } })
  fireEvent.click(screen.getByRole("button", { name: "Never" }))
  expect(window.location.hash).toContain("parts=ours.60-cash.40")
  expect(window.location.hash).toContain("reset=never")
  expect(slider("Cash").value).toBe("40")
})

it("keeps the final years of an own split closed until it is locked", async () => {
  const { container } = await show("parts=ours.50-sell.50")
  await ready()
  const final = () => screen.queryByRole("table", { name: /^Final test/ })
  expect(final()).toBeNull()
  expect(said()).toContain("The final test is closed until you lock your split")
  expect(said()).not.toContain("in the final test")
  expect(container.textContent).toContain("Lock to see")
  expect(
    screen.getByRole("link", { name: /used up/ }).getAttribute("href")
  ).toBe("#tuning")

  await press("Lock my split and show the final test")
  expect(final()).toBeTruthy()
  expect(document.activeElement?.id).toBe("period-final")
  expect(window.location.hash).toContain("locked=ours.50-sell.50")
  expect(container.textContent).toContain(
    "Locked before this split's result was shown."
  )
  expect(container.textContent).toContain("proves nothing")

  fireEvent.change(slider("Our system"), { target: { value: "70" } })
  expect(container.textContent).toContain(
    "Changed after looking. You locked Our system 50% and Always sell 50%."
  )
  await press("Go back to it")
  expect(slider("Our system").value).toBe("50")
  expect(container.textContent).toContain(
    "Locked before this split's result was shown."
  )
  // Another reset rule is a change too.
  await press("Never")
  expect(container.textContent).toContain("Changed after looking.")
})

it("closes the final years as soon as a fixed way is changed", async () => {
  await show("way=equal")
  await ready()
  expect(screen.getByRole("table", { name: /^Final test/ })).toBeTruthy()
  await press("More in Dips")
  expect(screen.queryByRole("table", { name: /^Final test/ })).toBeNull()
  // The lock takes the parts on screen, even before the address has them.
  await press("Lock my split and show the final test")
  const query = new URLSearchParams(window.location.hash.split("?")[1])
  expect(query.get("locked")).toBe(query.get("parts"))
  expect(query.get("locked")).toContain("dips.10")
})

it("shows the links of one system, or of all", async () => {
  await show()
  await ready()
  // The lower half is drawn after the first picture.
  const grid = await screen.findByRole("table", { name: /final test/ })
  expect(within(grid).getAllByRole("row")).toHaveLength(15)
  await userEvent.selectOptions(screen.getByLabelText("Links of"), "Always buy")
  const list = screen.getByRole("table", { name: "Links of Always buy" })
  expect(
    within(list).getByRole("row", { name: /^Always sell/ }).textContent
  ).toBe("Always sellclear, opposite ways−0.92−0.76")
})

it("says so when the file is broken", async () => {
  await show("", "{}")
  expect(await screen.findByText(/could not be loaded/)).toBeTruthy()
})
