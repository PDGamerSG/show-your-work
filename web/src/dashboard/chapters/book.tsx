import { OrderBook } from "@/components/order-book"
import type { ChapterProps } from "./props"

export default function Book({ period }: ChapterProps) {
  return <OrderBook period={period} />
}
