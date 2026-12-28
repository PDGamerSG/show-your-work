import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DataError, forgetAll, load } from "./data"

const answer = (body: string, status = 200) =>
  vi.fn(async () => new Response(body, { status }))
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: DataError) => error
  )

describe("loader", () => {
  beforeEach(forgetAll)
  afterEach(() => vi.unstubAllGlobals())

  it("reads from a relative path and only once", async () => {
    const fetch = answer(
      JSON.stringify({ periods: ["final"], default: "final" })
    )
    vi.stubGlobal("fetch", fetch)
    await load.index()
    await load.index()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/data\/index\.json$/)
    )
  })

  it("says which file is missing", async () => {
    vi.stubGlobal("fetch", answer("", 404))
    const error = await failure(load.summary("final"))
    expect(error).toBeInstanceOf(DataError)
    expect(error?.kind).toBe("missing")
    expect(error?.message).toContain("final/summary.json")
  })

  it("treats a web page sent in place of data as missing", async () => {
    vi.stubGlobal("fetch", answer("<!doctype html><p>hello</p>"))
    expect((await failure(load.index()))?.kind).toBe("missing")
  })

  it("refuses NaN, which is not JSON", async () => {
    vi.stubGlobal("fetch", answer('{"dates": [NaN]}'))
    expect((await failure(load.equity("final")))?.kind).toBe("broken")
  })

  it("refuses a lineup without a real curve among its six", async () => {
    const lineup = {
      factor: "trend",
      dates: [],
      curves: [[0], [0], [0], [0], [0], [0]],
      real_index: 6,
      all_fakes: [],
    }
    vi.stubGlobal("fetch", answer(JSON.stringify([lineup])))
    expect((await failure(load.lineup("final")))?.kind).toBe("broken")
  })

  it("rejects an exposure crossing dated before its decision", async () => {
    const run = {
      decision: "2026-09-21",
      date: "2026-09-18",
      before: 0.736,
      planned: 0.936,
      after: 0.941,
      days: 9,
      closed: ["AUD"],
    }
    const file = { label: "After the test", rows: [], dollar_runs: [run] }
    vi.stubGlobal("fetch", answer(JSON.stringify(file)))
    expect((await failure(load.limits("final")))?.kind).toBe("broken")
  })

  it("tries again after a failure", async () => {
    vi.stubGlobal("fetch", answer("", 500))
    expect((await failure(load.drills()))?.kind).toBe("network")
    vi.stubGlobal("fetch", answer("[]"))
    expect(await load.drills()).toEqual([])
  })

  it("points to afterwards for missing entries and rejects a wrong net vote", async () => {
    vi.stubGlobal("fetch", answer("", 404))
    expect((await failure(load.entries("final")))?.message).toContain(
      "afterwards"
    )
    const row = {
      decided: "2017-01-06",
      votes: [1, 0, 1, 0, 0],
      net_votes: -2,
      sentence: "BUY the Canadian dollar.",
    }
    vi.stubGlobal(
      "fetch",
      answer(
        JSON.stringify({
          label: "Looked at after the result.",
          by_trade: { "2017-01-09-CAD": row },
        })
      )
    )
    expect((await failure(load.entries("final")))?.kind).toBe("broken")
  })
})
