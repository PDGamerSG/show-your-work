import type { Candle } from "./rest"
import {
  ColorType,
  createChart as createLightWeightChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  LineStyle,
  type UTCTimestamp,
} from "lightweight-charts"

/* lightweight-charts parses hex/rgb only, so every value here has already
   been resolved from the CSS tokens by the caller. */
export type ChartTheme = {
  background: string
  text: string
  grid: string
  up: string
  down: string
  /** For a line that is neither up nor down. */
  line: string
}

/* The chart reads hex and rgb only, so the browser works out each colour first. */
const resolveColor = (value: string) => {
  const probe = document.createElement("span")
  probe.style.color = value
  document.body.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

export const chartTheme = (): ChartTheme => ({
  background: resolveColor("var(--card)"),
  text: resolveColor("var(--muted-foreground)"),
  grid: resolveColor("var(--border)"),
  up: resolveColor("var(--for)"),
  down: resolveColor("var(--against)"),
  line: resolveColor("var(--ring)"),
})

export class ChartManager {
  private chart: IChartApi
  private candleSeries: ISeriesApi<"Candlestick">
  private volumeSeries: ISeriesApi<"Histogram">
  private theme: ChartTheme

  constructor(
    container: HTMLElement,
    initialData: Candle[],
    theme: ChartTheme,
    intraday: boolean,
    /** After the point, in this market's own prices. */
    digits: number
  ) {
    this.theme = theme
    this.chart = createLightWeightChart(container, {
      autoSize: true,
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: theme.grid,
          labelBackgroundColor: theme.text,
          style: LineStyle.LargeDashed,
        },
        horzLine: {
          color: theme.grid,
          labelBackgroundColor: theme.text,
          style: LineStyle.LargeDashed,
        },
      },
      rightPriceScale: {
        borderVisible: false,
        ticksVisible: false,
        entireTextOnly: true,
        scaleMargins: { top: 0.08, bottom: 0.26 },
      },
      timeScale: {
        borderVisible: false,
        // Minute and hour candles need the clock; daily ones only the date.
        timeVisible: intraday,
        secondsVisible: false,
        rightOffset: 3,
      },
      // Horizontal lines only: the vertical ones fight the candles.
      grid: {
        horzLines: { color: theme.grid },
        vertLines: { visible: false },
      },
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
        fontFamily: "IBM Plex Sans Variable, system-ui, sans-serif",
      },
      handleScale: { axisPressedMouseMove: { price: false } },
    })

    this.candleSeries = this.chart.addCandlestickSeries({
      upColor: theme.up,
      downColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
      borderVisible: false,
      priceFormat: {
        type: "price",
        precision: digits,
        minMove: 10 ** -digits,
      },
    })

    // Volume rides in the bottom quarter on its own invisible scale so it
    // never distorts the price axis.
    this.volumeSeries = this.chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
      priceLineVisible: false,
      lastValueVisible: false,
    })
    this.chart
      .priceScale("volume")
      .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } })

    this.setData(initialData)
  }

  public applyTheme(theme: ChartTheme) {
    this.theme = theme
    this.chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: theme.background },
        textColor: theme.text,
      },
      grid: { horzLines: { color: theme.grid } },
      crosshair: {
        vertLine: { color: theme.grid, labelBackgroundColor: theme.text },
        horzLine: { color: theme.grid, labelBackgroundColor: theme.text },
      },
    })
    this.candleSeries.applyOptions({
      upColor: theme.up,
      downColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
    })
  }

  public setData(candles: Candle[]) {
    this.candleSeries.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    )
    this.volumeSeries.setData(
      candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color:
          c.close >= c.open
            ? withAlpha(this.theme.up, 0.35)
            : withAlpha(this.theme.down, 0.35),
      }))
    )
  }

  public fit() {
    this.chart.timeScale().fitContent()
  }

  public destroy() {
    this.chart.remove()
  }
}

// The resolved token arrives as "rgb(r, g, b)"; volume bars want it faded.
function withAlpha(color: string, alpha: number): string {
  const parts = color.match(/\d+(\.\d+)?/g)
  if (!parts || parts.length < 3) return color
  return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`
}
