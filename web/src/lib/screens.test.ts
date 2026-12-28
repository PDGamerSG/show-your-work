import { existsSync } from "node:fs"
import { expect, it } from "vitest"
import { TOOLS } from "@/dashboard/views"
import { CHAPTERS } from "./chapters"
import { SCREENS } from "./screens"

it("has a picture for every tool and every part of the test", () => {
  for (const { id } of [...TOOLS, ...CHAPTERS])
    expect(SCREENS[id], id).toBeTruthy()
  for (const id of Object.keys(SCREENS))
    expect(existsSync(`public/screens/${id}.webp`), id).toBe(true)
})
