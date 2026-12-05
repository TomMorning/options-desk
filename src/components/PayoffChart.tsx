import { useRef, useState } from 'react'
import type { Leg, Market } from '../lib/types'
import { nearestExpiry, pnlAt, spotGrid } from '../lib/position'
import { signed } from '../lib/format'

type Ghost = { legs: Leg[]; market: Market }

type Props = {
  legs: Leg[]
  market: Market
  onSpot?: (spot: number) => void
  ghost?: Ghost | null
  label?: string
}

const W = 800
const H = 460
const PAD_L = 58
const PAD_R = 18
const PAD_T = 16
const PAD_B = 36

function linePath(xs: number[], ys: number[], xOf: (n: number) => number, yOf: (n: number) => number) {
  return xs
    .map((x, i) => `${i ? 'L' : 'M'}${xOf(x).toFixed(1)} ${yOf(ys[i]).toFixed(1)}`)
    .join(' ')
}

function bandPath(
  xs: number[],
  ys: number[],
  positive: boolean,
  xOf: (n: number) => number,
  yOf: (n: number) => number,
) {
  let d = ''
  let open = false
  const y0 = yOf(0)
  const close = (x: number) => {
    d += `L ${x.toFixed(1)} ${y0.toFixed(1)} Z `
    open = false
  }
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i]
    const good = positive ? y >= 0 : y <= 0
    if (i > 0) {
      const prev = ys[i - 1]
      if ((prev >= 0) !== (y >= 0)) {
        const t = prev / (prev - y)
        const xc = xOf(xs[i - 1] + t * (xs[i] - xs[i - 1]))
        if (positive ? prev >= 0 : prev <= 0) close(xc)
        if (good) {
          d += `M ${xc.toFixed(1)} ${y0.toFixed(1)} L ${xOf(xs[i]).toFixed(1)} ${yOf(y).toFixed(1)} `
          open = true
        }
        continue
      }
    }
    if (!good) {
      if (open) close(xOf(xs[i - 1]))
      continue
    }
    if (!open) d += `M ${xOf(xs[i]).toFixed(1)} ${y0.toFixed(1)} L ${xOf(xs[i]).toFixed(1)} ${yOf(y).toFixed(1)} `
    else d += `L ${xOf(xs[i]).toFixed(1)} ${yOf(y).toFixed(1)} `
    open = true
  }
  if (open) close(xOf(xs[xs.length - 1]))
  return d
}

export function PayoffChart({ legs, market, onSpot, ghost, label = '盈亏图' }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const xs = spotGrid(legs, market.spot)
  const expH = nearestExpiry(legs)
  const exp = xs.map((spot) => pnlAt(legs, market, spot, expH))
  const mark = xs.map((spot) => pnlAt(legs, market, spot, market.daysForward))
  const ghostYs = ghost
    ? xs.map((spot) => pnlAt(ghost.legs, ghost.market, spot, nearestExpiry(ghost.legs)))
    : null
  const all = [...exp, ...mark, ...(ghostYs ?? []), 0]
  let min = Math.min(...all)
  let max = Math.max(...all)
  if (max - min < 0.5) {
    min -= 1
    max += 1
  }
  const pad = (max - min) * 0.12
  min -= pad
  max += pad
  const lo = xs[0]
  const hi = xs[xs.length - 1]
  const xOf = (s: number) => PAD_L + ((s - lo) / (hi - lo)) * (W - PAD_L - PAD_R)
  const yOf = (v: number) => PAD_T + ((max - v) / (max - min)) * (H - PAD_T - PAD_B)

  function spotFromEvent(clientX: number) {
    const svg = svgRef.current
    if (!svg) return market.spot
    const rect = svg.getBoundingClientRect()
    const vx = ((clientX - rect.left) / rect.width) * W
    const t = (vx - PAD_L) / (W - PAD_L - PAD_R)
    return Math.min(hi, Math.max(lo, lo + t * (hi - lo)))
  }

  const active = hover ?? market.spot
  const expNow = pnlAt(legs, market, active, expH)
  const markNow = pnlAt(legs, market, active, market.daysForward)
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const yTicks = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4)

  return (
    <div className="chart-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label}，标的 ${market.spot.toFixed(1)}，到期盈亏 ${signed(pnlAt(legs, market, market.spot, expH))}`}
        onPointerDown={(event) => {
          if (!onSpot) return
          event.currentTarget.setPointerCapture(event.pointerId)
          onSpot(spotFromEvent(event.clientX))
          setHover(spotFromEvent(event.clientX))
        }}
        onPointerMove={(event) => {
          const spot = spotFromEvent(event.clientX)
          setHover(spot)
          if (onSpot && event.currentTarget.hasPointerCapture(event.pointerId)) onSpot(spot)
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <pattern id="loss-hatch" width="7" height="7" patternUnits="userSpaceOnUse">
            <path d="M0 7 L7 0" stroke="rgba(164,54,72,0.35)" strokeWidth="1" />
          </pattern>
        </defs>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD_L} x2={W - PAD_R} y1={yOf(tick)} y2={yOf(tick)} className="grid-line" />
            <text x={PAD_L - 8} y={yOf(tick) + 4} textAnchor="end" className="axis-label">
              {Math.abs(tick) >= 10 ? tick.toFixed(0) : tick.toFixed(1)}
            </text>
          </g>
        ))}
        <line x1={PAD_L} x2={W - PAD_R} y1={yOf(0)} y2={yOf(0)} className="zero-line" />
        <path d={bandPath(xs, exp, true, xOf, yOf)} className="band-up" />
        <path d={bandPath(xs, exp, false, xOf, yOf)} className="band-down" />
        {ghostYs && <path d={linePath(xs, ghostYs, xOf, yOf)} className="line-ghost" />}
        <path d={linePath(xs, mark, xOf, yOf)} className="line-mark" />
        <path d={linePath(xs, exp, xOf, yOf)} className="line-exp" />
        <line x1={xOf(market.spot)} x2={xOf(market.spot)} y1={PAD_T} y2={H - PAD_B} className="spot-line" />
        <circle cx={xOf(market.spot)} cy={yOf(pnlAt(legs, market, market.spot, expH))} r="4.5" className="spot-dot" />
        {ticks.map((tick) => (
          <text key={tick} x={xOf(tick)} y={H - 12} textAnchor="middle" className="axis-label">
            {tick.toFixed(0)}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={xOf(hover)} x2={xOf(hover)} y1={PAD_T} y2={H - PAD_B} className="hover-line" />
            <rect x={Math.min(xOf(hover) + 10, W - 168)} y={22} width="150" height="46" rx="8" className="tip-bg" />
            <text x={Math.min(xOf(hover) + 20, W - 158)} y={40} className="tip-text">
              价格 {hover.toFixed(1)}
            </text>
            <text x={Math.min(xOf(hover) + 20, W - 158)} y={58} className="tip-text">
              到期 {signed(expNow)} · 盯市 {signed(markNow)}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
