import { Section } from "@/components/section"

const STEPS = [
  [
    "Everyone picks alone.",
    "Show the six curves. Nobody talks. Each student writes down a letter and one reason.",
  ],
  [
    "Count the hands.",
    "With no clue at all, about 1 student in 6 is right. In a class of 30, that is about 5.",
  ],
  [
    "Show the answer.",
    "Ask the ones who were right: did you know, or were you lucky? How could you tell?",
  ],
  [
    "Bring out all 999 fakes.",
    "Ask how many fakes the real one should beat before we believe it.",
  ],
  [
    "Change the subject.",
    "Try it with a new teaching method, a lucky charm, or a goalkeeper's saves. The question is the same.",
  ],
]

export function Classrooms() {
  return (
    <Section
      id="classrooms"
      title="For classrooms: lucky, or real?"
      intro={
        <p>
          The first exercise on this page works as a short lesson on chance. It
          needs no knowledge of money.{" "}
          <strong>Not tested with students.</strong>
        </p>
      }
    >
      <ol className="max-w-[42rem] list-decimal pl-7 marker:font-heading marker:font-bold">
        {STEPS.map(([title, text]) => (
          <li key={title} className="mt-3 pl-1.5">
            <strong>{title}</strong> {text}
          </li>
        ))}
      </ol>
    </Section>
  )
}
