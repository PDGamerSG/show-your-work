import { Button } from "@/components/ui/button"
import { sectionHref } from "../route"
import type { Mix } from "./data"
import { lookOf, writeLock, writeParts, type Choice } from "./engine"
import { partsInWords } from "./words"

type Set = (changes: Record<string, string | null>) => void

const UsedUp = () => (
  <>
    These years have already been{" "}
    <a href={sectionHref("tuning")}>used up by other tests</a>, so a good final
    result of your split proves nothing.
  </>
)

/** Stands in for the final result until the visitor locks a split. */
export function FinalClosed({
  mix,
  choice,
  set,
}: {
  mix: Mix
  choice: Choice
  set: Set
}) {
  function lock() {
    set({ locked: writeLock(mix, choice) })
    // The button goes away, so the heading of these years takes the focus.
    document.getElementById("period-final")?.focus({ preventScroll: true })
  }
  return (
    <div className="mt-3 flex grow flex-col items-start border-t border-border py-6 md:justify-center">
      <p className="max-w-[26rem] text-base leading-6">
        Set your split with the practice years only. When you are done, lock it
        to see what it did in the final test. Changes after that are marked as
        made after looking.
      </p>
      <Button className="mt-4 motion-reduce:transition-none" onClick={lock}>
        Lock my split and show the final test
      </Button>
      <p className="mt-4 max-w-[26rem] text-base leading-6 text-muted-foreground">
        <UsedUp />
      </p>
    </div>
  )
}

/** Goes with every final result of a visitor's own split. */
export function FinalNote({
  mix,
  choice,
  set,
}: {
  mix: Mix
  choice: Choice
  set: Set
}) {
  const changed = lookOf(choice) === "changed"
  const { own, reset } = choice.locked!
  return (
    <div className="mt-3 border-t border-border pt-3 text-base leading-5.5">
      {changed ? (
        <p>
          <strong>Changed after looking.</strong> You locked{" "}
          {partsInWords(mix, own)}
          {reset === "never" && ", never reset"}.{" "}
          <button
            type="button"
            onClick={() =>
              set({
                parts: writeParts(mix, own),
                way: null,
                reset: reset === "never" ? "never" : null,
              })
            }
            className="min-h-10 rounded-sm underline decoration-pencil underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
          >
            Go back to it
          </button>
        </p>
      ) : (
        <p>
          <strong>Locked before this split's result was shown.</strong> The
          tables show the final years of each single system, so this is not a
          blind test. Any change from here is made after looking.
        </p>
      )}
      <p className="mt-1.5 text-muted-foreground">
        <UsedUp />
      </p>
    </div>
  )
}
