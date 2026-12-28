import { Calendar } from "@/components/lab-calendar"
import { Desk } from "@/components/lab-desk"
import { News } from "@/components/lab-news"
import { Ready } from "@/components/lab-ready"
import { Selling } from "@/components/lab-selling"
import { Textbook } from "@/components/lab-textbook"
import { Staged } from "./staged"

export default function Lab() {
  return (
    <Staged>
      <Textbook />
      <Selling />
      <Calendar />
      <Desk />
      <News />
      <Ready />
    </Staged>
  )
}
