import { createRoot } from "react-dom/client"
import "../index.css"
import "./dashboard.css"
import { Dashboard } from "./app"

createRoot(document.getElementById("root")!).render(<Dashboard />)
