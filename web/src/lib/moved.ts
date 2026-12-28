import { chapterOf, placeIn } from "./chapters"

/** Every section used to be on the homepage. An old link, such as "/#tuning", still finds it. */
export const movedTo = (hash: string): string | null =>
  chapterOf(placeIn(hash)) ? `dashboard/${hash}` : null
