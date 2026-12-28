import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { actionValue, VoteShape } from "@/components/marks"
import { Part } from "@/components/section"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { ACTIONS } from "@/lib/day"
import type { Action } from "@/lib/types"

export interface Override {
  action: Action
  reason: string
}

const focusOnce = (element: HTMLElement | null) => element?.focus()

export function Overrule({
  system,
  onSave,
}: {
  system: Action
  onSave: (value: Override) => void
}) {
  const [open, setOpen] = useState(false)
  const [action, setAction] = useState<Action | null>(null)
  const [reason, setReason] = useState("")
  const [tried, setTried] = useState(false)
  const noAction = tried && !action
  const noReason = tried && !reason.trim()

  return (
    <Part title="Do you disagree?">
      {!open ? (
        <>
          <p className="mb-3 max-w-[42rem]">
            You can overrule the system. Both answers are kept, and the backtest
            does not change.
          </p>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Overrule this decision
          </Button>
        </>
      ) : (
        <form
          noValidate
          className="max-w-xl"
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (action && reason.trim())
              onSave({ action, reason: reason.trim() })
          }}
        >
          <FieldGroup>
            <FieldSet>
              <FieldLegend>
                The system says {system}. What do you say?
              </FieldLegend>
              <ToggleGroup
                variant="outline"
                aria-label="Your answer"
                value={action ? [action] : []}
                onValueChange={(value) =>
                  setAction((value[0] as Action | undefined) ?? null)
                }
              >
                {ACTIONS.filter((a) => a !== system).map((a) => (
                  <ToggleGroupItem key={a} value={a}>
                    <VoteShape value={actionValue(a)} />
                    {a}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {noAction && <FieldError>Choose your answer.</FieldError>}
            </FieldSet>
            <Field data-invalid={noReason || undefined}>
              <FieldLabel htmlFor="reason">Why?</FieldLabel>
              <Textarea
                id="reason"
                rows={3}
                maxLength={400}
                value={reason}
                aria-invalid={noReason || undefined}
                aria-describedby="reason-help"
                onChange={(event) => setReason(event.target.value)}
              />
              <FieldDescription id="reason-help">
                Kept on this page only. It is gone when you close or reload the
                page.
              </FieldDescription>
              {noReason && (
                <FieldError>
                  Write a reason. An answer without one cannot be checked later.
                </FieldError>
              )}
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Overrule this decision</Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </FieldGroup>
        </form>
      )}
    </Part>
  )
}

export function Mark({
  override,
  system,
  takeFocus,
  onRemove,
}: {
  override: Override
  system: Action
  takeFocus: boolean
  onRemove: () => void
}) {
  const still = useReducedMotion()
  return (
    <motion.section
      aria-label="Your answer"
      ref={takeFocus ? focusOnce : undefined}
      tabIndex={-1}
      initial={still ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="mt-8 max-w-[44rem] border-l-4 border-pen pl-5 outline-none"
    >
      <p className="font-heading text-2xl leading-tight font-bold text-pen">
        <VoteShape
          value={actionValue(override.action)}
          className="mr-2 size-5"
        />
        You say {override.action}
      </p>
      <p className="mt-2 break-words text-pen">{override.reason}</p>
      <p className="mt-2">
        The system still says {system}. Both answers are kept side by side.
        Yours changes nothing in the backtest.
      </p>
      <Button variant="outline" className="mt-3" onClick={onRemove}>
        Take my answer back
      </Button>
    </motion.section>
  )
}
