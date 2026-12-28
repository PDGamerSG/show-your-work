// Takes the pictures of the dashboard that the homepage and the Start here page show. Run it with the page open on a local server:
//   npm run build && npx vite preview --port 5201 &
//   node scripts/screens.mjs http://localhost:5201/
// Names after the address take only those: ... http://localhost:5201/ five lab
import { chromium } from "playwright"
import { execFileSync } from "node:child_process"

const base = process.argv[2] ?? "http://localhost:5201/"
const WIDE = { width: 1180, height: 620 }
const NARROW = { width: 760, height: 620 }
const SMALL = { width: 720, height: 450 }
/** [name, address, window, first element to show] */
const SCREENS = [
  ["overview", "#/overview?period=final", WIDE, "#balance-title"],
  ["trades", "#/trades?period=final", NARROW, "table"],
  ["builder", "#/builder", NARROW, "main .panel"],
  ["shock", "#/shock?period=final", WIDE, "main .panel"],
  ["mix", "#/mix", WIDE, "main .panel"],
  ["exchange", "#/exchange/trade/EUR_USD", WIDE, "#main"],
  ["five", "#five", SMALL, "[aria-labelledby=beaten-title]"],
  ["reason", "#day", SMALL, "#day-detail"],
  ["decisions", "#day", SMALL, "#day table"],
  ["result", "#results", SMALL, "#results h3:has-text('Balance against')"],
  ["risks", "#dollar", SMALL, "#dollar h2"],
  ["checks", "#peek", SMALL, "text=Move the cut."],
  ["lab", "#textbook", SMALL, "text=Each dot is one rule"],
  ["book", "#order-book", SMALL, "text=People waiting to trade"],
]

const only = process.argv.slice(3)
const browser = await chromium.launch()
await Promise.all(
  SCREENS.filter(([name]) => !only.length || only.includes(name)).map(
    async ([name, address, size, first]) => {
      const page = await browser.newPage({
        viewport: {
          width: size === WIDE ? 1320 : name === "five" ? 768 : 800,
          height: 1100,
        },
        deviceScaleFactor: 1.5,
      })
      await page.goto(base + "dashboard/" + address)
      await page.waitForTimeout(3500)
      // The menu is left out: the picture is about the tool.
      await page.addStyleTag({
        content: ":root{--side:0rem!important} aside{display:none!important}",
      })
      await page.waitForTimeout(600)
      // Bring it to the top. The page keeps a linked section in place only until somebody scrolls.
      await page.mouse.wheel(0, 1)
      await page
        .locator(first)
        .first()
        .evaluate((e) =>
          window.scrollBy(0, e.getBoundingClientRect().top - 100)
        )
      await page.waitForTimeout(500)
      const box = await page.locator(first).first().boundingBox()
      const file = `public/screens/${name}.png`
      const x = name === "five" ? box.x : Math.max(0, box.x - 20)
      await page.screenshot({
        path: file,
        clip: {
          x,
          y: Math.max(
            0,
            box.y - (["exchange", "decisions", "five"].includes(name) ? 0 : 20)
          ),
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
    }
  )
)
await browser.close()
