import { lazy, useState, type ComponentType } from "react"

export interface Part<P> {
  /** Get the code. Calling it again costs nothing. */
  load: () => Promise<{ default: ComponentType<P> }>
  Screen: ComponentType<P>
}

/**
 * Like `lazy`, but code that has already arrived is drawn at once. `lazy` always shows its
 * loader first, and React then keeps that loader up for 300 ms.
 */
export function part<P extends object>(
  get: () => Promise<{ default: ComponentType<P> }>
): Part<P> {
  let here: ComponentType<P> | undefined
  const load = async () => {
    const file = await get()
    here = file.default
    return file
  }
  const Later = lazy(load) as unknown as ComponentType<P>
  function Screen(props: P) {
    const [Drawn] = useState<ComponentType<P>>(() => here ?? Later)
    return <Drawn {...props} />
  }
  return { load, Screen }
}
