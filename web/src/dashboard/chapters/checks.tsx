import { Classrooms } from "@/components/classrooms"
import { Peeking } from "@/components/peeking"
import { Foldable } from "@/lib/foldable"
import { Staged } from "./staged"

export default function Checks() {
  return (
    <Staged>
      <Peeking />
      <Foldable>
        <Classrooms />
      </Foldable>
    </Staged>
  )
}
