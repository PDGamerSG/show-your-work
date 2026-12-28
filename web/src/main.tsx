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
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}
