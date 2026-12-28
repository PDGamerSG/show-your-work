import { Classrooms } from "@/components/classrooms"
import { Noticing } from "@/components/noticing"
import { Peeking } from "@/components/peeking"
import { Foldable } from "@/lib/foldable"
import { Staged } from "./staged"

export default function Checks() {
  return (
    <Staged>
      <Peeking />
      <Noticing />
      <Foldable>
        <Classrooms />
      </Foldable>
    </Staged>
  )
}
