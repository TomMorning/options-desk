import { useId, useRef, useState } from 'react'
import { signedUsd, tooltipWidth, usd } from '../lib/format'
import {
  breakevenLabelLayout,
  nearestExpiry,
  optionStrikes,
  pnlAt,
  spotFromChartX,
  spotGrid,
  summarize,
} from '../lib/position'
import type { Leg, Market } from '../lib/types'

export type ChartGhost = {
  legs: Leg[]
  market: Market
  label?: string
}

type Props = {
  legs: Leg[]
  market: Market
  scale?: number
  onSpot?: (spot: number) => void
  ghost?: ChartGhost | null
  label?: string
  showMarkers?: boolean
  showMarkLine?: boolean
}

const W = 800
const H = 430
const PAD_L = 68
const PAD_R = 20
const PAD_T = 22
const PAD_B = 42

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

function fmtAxis(value: number) {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(1)}k`
  if (abs >= 10) return `${sign}$${abs.toFixed(0)}`
  if (abs < 0.05) return '$0'
  return `${sign}$${abs.toFixed(1)}`
}

export function PayoffChart({
  legs,
  market,
  scale = 1,
  onSpot,
  ghost,
  label = '盈亏图',
  showMarkers = true,
  showMarkLine = true,
}: Props) {
  const uid = useId().replace(/:/g, '')
  const hatchId = `loss-hatch-${uid}`
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRangeRef = useRef<[number, number] | null>(null)
  const [hover, setHover] = useState<number | null>(null)

  const xs = spotGrid(legs, market.spot)
  const expH = nearestExpiry(legs)
  const exp = xs.map((spot) => pnlAt(legs, market, spot, expH) * scale)
  const mark = showMarkLine ? xs.map((spot) => pnlAt(legs, market, spot, market.daysForward) * scale) : null
  const ghostYs = ghost
    ? xs.map((spot) => pnlAt(ghost.legs, ghost.market, spot, nearestExpiry(ghost.legs)) * scale)
    : null

  const all = [...exp, ...(mark ?? []), ...(ghostYs ?? []), 0]
  let min = Math.min(...all)
  let max = Math.max(...all)
  if (max - min < 0.5 * scale) {
    min -= scale
    max += scale
  }
  const pad = (max - min) * 0.14
  min -= pad
  max += pad

  const lo = xs[0]
  const hi = xs[xs.length - 1]
  const xOf = (s: number) => PAD_L + ((s - lo) / (hi - lo)) * (W - PAD_L - PAD_R)
  const yOf = (v: number) => PAD_T + ((max - v) / (max - min)) * (H - PAD_T - PAD_B)

  function spotFromEvent(clientX: number, range?: [number, number] | null) {
    const svg = svgRef.current
    if (!svg) return market.spot
    const rect = svg.getBoundingClientRect()
    const vx = ((clientX - rect.left) / rect.width) * W
    const [rLo, rHi] = range ?? [lo, hi]
    return spotFromChartX(vx, PAD_L, PAD_R, W, rLo, rHi)
  }

  const active = hover ?? market.spot
  const expNow = pnlAt(legs, market, active, expH) * scale
  const markNow = pnlAt(legs, market, active, market.daysForward) * scale
  const ghostNow = ghost ? pnlAt(ghost.legs, ghost.market, active, nearestExpiry(ghost.legs)) * scale : null
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const yTicks = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4)

  const strikes = showMarkers
    ? optionStrikes(legs).filter((k) => k > lo + (hi - lo) * 0.04 && k < hi - (hi - lo) * 0.04).slice(0, 4)
    : []
  const breakevens = showMarkers
    ? summarize(legs, market).breakevens.filter((be) => be > lo + 0.5 && be < hi - 0.5).slice(0, 3)
    : []

  const tipLines =
    hover === null
      ? []
      : [
          `标的 ${usd(hover, 1)}`,
          showMarkLine
            ? `到期 ${signedUsd(expNow)} · 当前 ${signedUsd(markNow)}`
            : ghostNow !== null && ghost?.label
              ? `主线 ${signedUsd(expNow)} · ${ghost.label} ${signedUsd(ghostNow)}`
              : `到期 ${signedUsd(expNow)}`,
        ]
  const tipW = tipLines.length ? tooltipWidth(tipLines) : 160
  const hoverX = hover !== null ? xOf(hover) : 0
  const tipX = hoverX + 12 + tipW > W - PAD_R ? Math.max(PAD_L + 4, hoverX - tipW - 12) : hoverX + 12

  return (
    <div className="chart-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label}，标的价格 ${usd(market.spot, 1)}，到期盈亏 ${signedUsd(pnlAt(legs, market, market.spot, expH) * scale)}`}
        onPointerDown={(event) => {
          if (!onSpot) return
          dragRangeRef.current = [lo, hi]
          event.currentTarget.setPointerCapture(event.pointerId)
          const spot = spotFromEvent(event.clientX, dragRangeRef.current)
          onSpot(spot)
          setHover(spot)
        }}
        onPointerMove={(event) => {
          const isDragging = Boolean(onSpot && event.currentTarget.hasPointerCapture(event.pointerId))
          const spot = spotFromEvent(event.clientX, isDragging ? dragRangeRef.current : null)
          setHover(spot)
          if (isDragging && onSpot) onSpot(spot)
        }}
        onPointerUp={() => {
          dragRangeRef.current = null
        }}
        onPointerCancel={() => {
          dragRangeRef.current = null
        }}
        onPointerLeave={() => {
          if (!dragRangeRef.current) setHover(null)
        }}
      >
        <defs>
          <pattern id={hatchId} width="7" height="7" patternUnits="userSpaceOnUse">
            <path d="M0 7 L7 0" stroke="rgba(184, 58, 58, 0.28)" strokeWidth="1" />
          </pattern>
        </defs>

        {yTicks.map((tick) => (
          <g key={tick}>
            <line x1={PAD_L} x2={W - PAD_R} y1={yOf(tick)} y2={yOf(tick)} className="grid-line" />
            <text x={PAD_L - 8} y={yOf(tick) + 4} textAnchor="end" className="axis-label">
              {fmtAxis(tick)}
            </text>
          </g>
        ))}

        <line x1={PAD_L} x2={W - PAD_R} y1={yOf(0)} y2={yOf(0)} className="zero-line" />

        {strikes.map((k) => {
          const x = xOf(k)
          return (
            <g key={`k-${k}`}>
              <line x1={x} x2={x} y1={PAD_T} y2={H - PAD_B} className="strike-line" />
              <text x={x} y={PAD_T - 6} textAnchor="middle" className="strike-label">
                K=${k}
              </text>
            </g>
          )
        })}

        <path d={bandPath(xs, exp, true, xOf, yOf)} className="band-up" />
        <path d={bandPath(xs, exp, false, xOf, yOf)} fill={`url(#${hatchId})`} />
        {mark && <path d={linePath(xs, mark, xOf, yOf)} className="line-mark" />}
        <path d={linePath(xs, exp, xOf, yOf)} className="line-exp" />
        {ghostYs && <path d={linePath(xs, ghostYs, xOf, yOf)} className="line-ghost" />}

        {breakevens.map((be) => {
          const bx = xOf(be)
          const by = yOf(0)
          const step = Math.max(0.2, (hi - lo) * 0.01)
          const slopeSign = pnlAt(legs, market, be + step, expH) - pnlAt(legs, market, Math.max(0, be - step), expH)
          const pos = breakevenLabelLayout(bx, by, slopeSign, PAD_L, W - PAD_R)
          return (
            <g key={`be-${be.toFixed(2)}`}>
              <circle cx={bx} cy={by} r="4" className="be-dot" />
              <text x={pos.x} y={pos.y} textAnchor={pos.anchor} className="be-label">
                打平 ${be.toFixed(1)}
              </text>
            </g>
          )
        })}

        <line x1={xOf(market.spot)} x2={xOf(market.spot)} y1={PAD_T} y2={H - PAD_B} className="spot-line" />
        <circle
          cx={xOf(market.spot)}
          cy={yOf(pnlAt(legs, market, market.spot, expH) * scale)}
          r="5"
          className="spot-dot"
        />

        {ticks.map((tick) => (
          <text key={tick} x={xOf(tick)} y={H - 14} textAnchor="middle" className="axis-label">
            ${tick.toFixed(0)}
          </text>
        ))}

        {hover !== null && (
          <g>
            <line x1={hoverX} x2={hoverX} y1={PAD_T} y2={H - PAD_B} className="hover-line" />
            <rect x={tipX} y={PAD_T + 4} width={tipW} height="48" rx="8" className="tip-bg" />
            <text x={tipX + 12} y={PAD_T + 23} className="tip-text">
              {tipLines[0]}
            </text>
            <text x={tipX + 12} y={PAD_T + 42} className="tip-text">
              {tipLines[1]}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
