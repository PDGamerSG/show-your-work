import { createRoot } from "react-dom/client"
import "./exchange.css"
import { App } from "./app"

try {
  if (localStorage.getItem("theme") === "light")
    document.documentElement.classList.add("light")
} catch {
  // Storage is switched off, so the page stays dark.
}

createRoot(document.getElementById("root")!).render(<App />)
