import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App"
import { movedTo } from "./lib/moved"

function follow() {
  const moved = movedTo(window.location.hash)
  if (moved) window.location.replace(moved)
  return moved
}

window.addEventListener("hashchange", follow)
if (!follow()) {
  // The dashboard is the next click, so its code comes while the visitor reads this page.
  window.addEventListener(
    "load",
    () =>
      setTimeout(() => void import("./dashboard/app").catch(() => {}), 1500),
    { once: true }
  )
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}
