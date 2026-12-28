import {
  ColorType,
  createChart,
  LineStyle,
  LineType,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts"
import { chartTheme } from "./chart"

/** One real price a day. Each holds until the next, so nothing is drawn in between. */
export class PastChart {
  private readonly chart: IChartApi
  private readonly series: ISeriesApi<"Area">
  private dates: string[] = []

  constructor(box: HTMLElement, onPick: (day: string) => void) {
    this.chart = createChart(box, {
      autoSize: true,
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, minBarSpacing: 0.05 },
      layout: { fontFamily: "IBM Plex Sans Variable, system-ui, sans-serif" },
    })
    this.series = this.chart.addAreaSeries({
      lineWidth: 2,
      lineType: LineType.WithSteps,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    this.chart.subscribeClick(({ time }) => {
      if (typeof time === "string") onPick(time)
    })
    this.paint()
  }

  show(dates: string[], prices: number[], digits: number) {
    this.dates = dates
    this.series.applyOptions({
      priceFormat: {
        type: "price",
        precision: digits,
        minMove: 10 ** -digits,
      },
    })
    this.series.setData(dates.map((time, i) => ({ time, value: prices[i] })))
  }

  /** Show the years up to this day, and mark it. */
  look(day: string, years: number | null) {
    this.series.setMarkers([
      {
        time: day,
        position: "inBar",
        shape: "circle",
        color: chartTheme().text,
        size: 1.5,
      },
    ])
    const last = this.dates.at(-1)!
    if (years === null) return this.chart.timeScale().fitContent()
    // Leave some room after the day, but never beyond the last price.
    const half = (years * 365.25 * 86_400_000) / 2
    const middle = Math.min(Date.parse(day), Date.parse(last) - half)
    const from = new Date(Math.max(middle - half, Date.parse(this.dates[0])))
    const to = new Date(Math.min(middle + half, Date.parse(last)))
    this.chart.timeScale().setVisibleRange({
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
    })
  }

  paint() {
    const { background, text, grid, line } = chartTheme()
    this.chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: background },
        textColor: text,
      },
      grid: { horzLines: { color: grid }, vertLines: { visible: false } },
      crosshair: {
        vertLine: { color: text, style: LineStyle.Dashed },
        horzLine: { color: text, style: LineStyle.Dashed },
      },
    })
    this.series.applyOptions({
      lineColor: line,
      topColor: line.replace("rgb(", "rgba(").replace(")", ", 0.22)"),
      bottomColor: "transparent",
    })
  }

  destroy() {
    this.chart.remove()
  }
}
