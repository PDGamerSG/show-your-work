// Takes the pictures of the dashboard that the homepage shows. Run it with the page open on a local server:
//   npm run build && npx vite preview --port 5201 &
//   node scripts/screens.mjs http://localhost:5201/
import { chromium } from "playwright"
import { execFileSync } from "node:child_process"

const base = process.argv[2] ?? "http://localhost:5201/"
const WIDE = { width: 1180, height: 620 }
const NARROW = { width: 760, height: 620 }
/** [name, address, window, first element to show] */
const SCREENS = [
  ["overview", "#/overview?period=final", WIDE, "#balance-title"],
  ["trades", "#/trades?period=final", NARROW, "table"],
  ["builder", "#/builder", NARROW, "main .panel"],
  ["shock", "#/shock?period=final", WIDE, "main .panel"],
  ["mix", "#/mix", WIDE, "main .panel"],
  ["exchange", "#/exchange/trade/EUR_USD", WIDE, "#main"],
]

const browser = await chromium.launch()
await Promise.all(
  SCREENS.map(async ([name, address, size, first]) => {
    const page = await browser.newPage({
      viewport: { width: size === WIDE ? 1320 : 800, height: 1100 },
      deviceScaleFactor: 1.5,
    })
    await page.goto(base + "dashboard/" + address)
    await page.waitForTimeout(3500)
    // The menu is left out: the picture is about the tool.
    await page.addStyleTag({
      content: ":root{--side:0rem!important} aside{display:none!important}",
    })
    await page.waitForTimeout(600)
    const box = await page.locator(first).first().boundingBox()
    const file = `public/screens/${name}.png`
    const x = Math.max(0, box.x - 20)
    await page.screenshot({
      path: file,
      clip: {
        x,
        y: Math.max(0, box.y - (name === "exchange" ? 0 : 20)),
        ...size,
      },
    })
    execFileSync(
      "python3",
      [
        "-c",
        `from PIL import Image; import os
i = Image.open("${file}").convert("RGB"); i.save("public/screens/${name}.webp", quality=80, method=6); os.remove("${file}"); print("${name}", i.size, os.path.getsize("public/screens/${name}.webp") // 1024, "KB")`,
      ],
      { stdio: "inherit" }
    )
  })
)
await browser.close()
