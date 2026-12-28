import { createContext, createElement, type ReactNode } from "react"

/** True where a section may stay closed until it is asked for. */
export const FoldableContext = createContext(false)

export const Foldable = ({ children }: { children: ReactNode }) =>
  createElement(FoldableContext, { value: true }, children)
