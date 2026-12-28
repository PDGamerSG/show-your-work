import { createRoot } from "react-dom/client"
import "../index.css"
import "./dashboard.css"
import { load } from "@/lib/data"
import { Dashboard } from "./app"
import { welcome } from "./first-visit"
import { partOf, warm, warmTheRest } from "./warm"

welcome()

// Ask for everything the first screen needs at once, not one file after the other.
const { id, period } = partOf(window.location.hash)
void load.index().catch(() => {})
void warm(id, period)

createRoot(document.getElementById("root")!).render(<Dashboard />)

const rest = () => setTimeout(() => void warmTheRest(id, period), 600)
if (document.readyState === "complete") rest()
else window.addEventListener("load", rest, { once: true })
