import { Button } from "@/components/ui/button"

const STEPS = [
  [
    "0 to 3",
    "Look.",
    "Show the Reading club marks. Nobody talks. Everyone writes “worked” or “lucky”, and one reason.",
  ],
  [
    "3 to 6",
    "Shuffle.",
    "Count the hands. Press “Shuffle the labels”. Ask what moved and what stayed.",
  ],
  [
    "6 to 9",
    "Guess first.",
    "Everyone writes how many of the 999 fakes the real gap will beat. Then show them all. Is it enough?",
  ],
  [
    "9 to 15",
    "Play it with cards.",
    "Ten pupils drew lots for a method. New: 16, 19, 14, 18, 15. Old: 11, 13, 17, 10, 12. New is 3.8 points ahead. Pairs write the ten scores on cards, shuffle, deal five and five, and work out the gap.",
  ],
  [
    "15 to 17",
    "Decide.",
    "Mark every pair’s gap on the board. Then say: of all 252 ways to deal, 7 give 3.8 or more. Lucky, or real?",
  ],
  [
    "17 to 20",
    "Write one sentence.",
    "Every school used a new app, and scores rose 6 points. What can you say?",
  ],
]

const ANSWERS = [
  "Last question: we can’t tell, because nobody went without the app.",
  "7 in 252 is how often luck alone does this well. It is not the chance that the method is useless.",
  "“Can’t tell” does not mean “does not work”.",
  "Cards can move one by one because each pupil drew a lot. When whole classes join, whole classes must move.",
]

const STANDARDS = [
  [
    "US, HSS-IC.A.2",
    "decide whether a result fits what chance would give. Minutes 0 to 9.",
  ],
  [
    "US, HSS-IC.B.5",
    "compare two treatments in a randomised experiment. The card shuffle only.",
  ],
  [
    "India, CBSE Class 12 Applied Mathematics, Unit 5, Inferential Statistics",
    "the concept of statistical significance.",
  ],
]

/** The print rules in index.css leave out everything except the lesson. */
function printLesson() {
  const page = document.documentElement
  page.dataset.print = "lesson"
  window.addEventListener("afterprint", () => delete page.dataset.print, {
    once: true,
  })
  window.print()
}

export function Lesson() {
  return (
    <details className="lesson mt-5 max-w-3xl">
      <summary className="cursor-pointer font-heading text-xl leading-snug font-bold text-balance">
        A 20-minute lesson: lucky, or real?
      </summary>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p>
          Ages 15 to 18. You need a screen and ten cards for each pair.
          <br />
          <strong>Made-up data. Not tested with students.</strong>
        </p>
        <Button variant="outline" className="not-printed" onClick={printLesson}>
          Print the lesson
        </Button>
      </div>
      <ol className="mt-4 border-t border-foreground/30">
        {STEPS.map(([minutes, title, text]) => (
          <li
            key={title}
            className="gap-x-5 border-b border-foreground/30 py-2 sm:grid sm:grid-cols-[8.5rem_1fr]"
          >
            <span className="block font-mono text-base text-muted-foreground">
              {minutes} min
            </span>
            <span>
              <strong>{title}</strong> {text}
            </span>
          </li>
        ))}
      </ol>
      <h3 className="mt-6 text-lg">For the teacher</h3>
      <ul className="mt-1 list-disc pl-6">
        {ANSWERS.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <h3 className="mt-6 text-lg">Where it fits</h3>
      <ul className="mt-1 list-disc pl-6">
        {STANDARDS.map(([name, text]) => (
          <li key={name}>
            <strong>{name}:</strong> {text}
          </li>
        ))}
      </ul>
    </details>
  )
}
