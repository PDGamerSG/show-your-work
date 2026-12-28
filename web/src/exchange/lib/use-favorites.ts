import { useSyncExternalStore } from "react"

const KEY = "favorite-markets"
const watchers = new Set<() => void>()

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]")
    return Array.isArray(saved)
      ? saved.filter((s) => typeof s === "string")
      : []
  } catch {
    return []
  }
}
let favorites = read()

function toggle(symbol: string) {
  favorites = favorites.includes(symbol)
    ? favorites.filter((s) => s !== symbol)
    : [...favorites, symbol]
  try {
    localStorage.setItem(KEY, JSON.stringify(favorites))
  } catch {
    // The stars still work until the page is closed.
  }
  watchers.forEach((tell) => tell())
}

const follow = (tell: () => void) => {
  watchers.add(tell)
  return () => {
    watchers.delete(tell)
  }
}

/** Starred markets. Every list on the page shows the same ones. */
export function useFavorites() {
  const list = useSyncExternalStore(follow, () => favorites)
  return {
    favorites: list,
    toggle,
    isFavorite: (s: string) => list.includes(s),
  }
}
