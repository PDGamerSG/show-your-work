import { dataUrl } from "./data"
import type { ReceiptFile } from "./types"

/** The file and the number that the second button changes. */
export const CHANGED_FILE = "final/summary.json"
const TOTAL_RETURN = /("total_return":)(-?\d+\.\d)(\d)(\d*)/

type Bytes = Uint8Array<ArrayBuffer>

/** One number before and after: the same start and end, with another digit between them. */
export interface DigitChange {
  start: string
  before: string
  after: string
  end: string
}

export interface Checked {
  matched: number
  different: (ReceiptFile & { found: string })[]
  /** Files that did not download, so nobody can say if they match. */
  failed: string[]
  change: DigitChange | null
}

/** Browsers offer this only on https and on localhost. */
export const canCheck = () => Boolean(globalThis.crypto?.subtle)

/** SHA-256 of the raw bytes, written as 64 letters and digits. */
async function fingerprint(bytes: Bytes): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("")
}

/** Changes the second decimal of the total return, in this copy only. */
export function changeDigit(bytes: Bytes): [Bytes, DigitChange | null] {
  const text = new TextDecoder().decode(bytes)
  const found = TOTAL_RETURN.exec(text)
  if (!found) return [bytes, null]
  const [whole, name, start, before, end] = found
  const after = String((Number(before) + 1) % 10)
  const changed = text.replace(whole, name + start + after + end)
  return [new TextEncoder().encode(changed), { start, before, after, end }]
}

async function download(path: string): Promise<Bytes> {
  const response = await fetch(dataUrl(path))
  if (!response.ok) throw new Error(`error ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

/** Downloads the files one by one and compares each fingerprint with the receipt. */
export async function checkFiles(
  files: ReceiptFile[],
  changeOne: boolean,
  onProgress: (done: number) => void
): Promise<Checked> {
  const result: Checked = {
    matched: 0,
    different: [],
    failed: [],
    change: null,
  }
  for (const [i, file] of files.entries()) {
    let bytes: Bytes | null = null
    try {
      bytes = await download(file.path)
    } catch {
      result.failed.push(file.path)
    }
    if (bytes) {
      if (changeOne && file.path === CHANGED_FILE)
        [bytes, result.change] = changeDigit(bytes)
      const found = await fingerprint(bytes)
      if (found === file.sha256) result.matched += 1
      else result.different.push({ ...file, found })
    }
    onProgress(i + 1)
  }
  return result
}
