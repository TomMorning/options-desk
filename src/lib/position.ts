import { round2 } from './format'
import { bsGreeks, bsPrice } from './math'
import type { Greeks, Kind, Leg, Market } from './types'

export type PositionRisk = 'capped' | 'stock-down' | 'unlimited'

export type Summary = {
  mtm: number
  atExpiry: number
  maxProfit: number
  maxLoss: number
  breakevens: number[]
  net: number
  hasStock: boolean
  greeks: Greeks
  pop: number | null
  openUpside: 'profit' | 'loss' | 'flat'
  risk: PositionRisk
  mixedExpiry: boolean
}

export function signOf(leg: Leg) {
  return leg.side === 'long' ? 1 : -1
}

export function optionStrikes(legs: Leg[]) {
  const set = new Set<number>()
  for (const leg of legs) {
    if (leg.kind !== 'stock' && leg.strike > 0) set.add(leg.strike)
  }
  return [...set].sort((a, b) => a - b)
}

export function spotFromChartX(
  vx: number,
  padL: number,
  padR: number,
  width: number,
  rangeLo: number,
  rangeHi: number,
) {
  const t = (vx - padL) / (width - padL - padR)
  return Math.min(rangeHi, Math.max(rangeLo, rangeLo + t * (rangeHi - rangeLo)))
}

export function breakevenLabelLayout(
  bx: number,
  by: number,
  slopeSign: number,
  minX: number,
  maxX: number,
): { x: number; y: number; anchor: 'start' | 'end' } {
  const labelMargin = 82
  if (slopeSign >= 0) {
    // Curve rises bottom-left -> top-right: top-left is open space; flip to bottom-right if near left edge
    if (bx - labelMargin < minX) {
      return { x: bx + 8, y: by + 18, anchor: 'start' }
    }
    return { x: bx - 8, y: by - 10, anchor: 'end' }
  }
  // Curve falls top-left -> bottom-right: top-right is open space; flip to bottom-left if near right edge
  if (bx + labelMargin > maxX) {
    return { x: bx - 8, y: by + 18, anchor: 'end' }
  }
  return { x: bx + 8, y: by - 10, anchor: 'start' }
}

export function switchLegKind(leg: Leg, nextKind: Kind, market: Market): Leg {
  if (leg.kind === nextKind) return leg
  if (nextKind === 'stock') {
    return { ...leg, kind: 'stock', strike: 0, dte: 0, entry: round2(market.spot) }
  }
  const strike = leg.kind === 'stock' || leg.strike <= 0 ? round2(market.spot) : leg.strike
  const minDte = Math.max(45, Math.ceil(market.daysForward) + 45)
  const dte = leg.kind === 'stock' || leg.dte <= market.daysForward ? minDte : leg.dte
  const T = Math.max(0, dte - market.daysForward) / 365
  const entry = round2(
    bsPrice({
      S: market.spot,
      K: strike,
      T,
      sigma: market.iv,
      r: market.r,
      q: market.q,
      kind: nextKind,
    }),
  )
  return { ...leg, kind: nextKind, strike, dte, entry }
}

export function nearestExpiry(legs: Leg[]) {
  const dtes = legs.filter((leg) => leg.kind !== 'stock').map((leg) => leg.dte)
  if (!dtes.length) return 0
  return Math.min(...dtes)
}

export function expiryLabel(legs: Leg[]) {
  return mixedExpiry(legs) ? '近月到期时' : '到期'
}

export function mixedExpiry(legs: Leg[]) {
  const dtes = legs.filter((leg) => leg.kind !== 'stock').map((leg) => leg.dte)
  if (dtes.length < 2) return false
  return Math.max(...dtes) - Math.min(...dtes) > 1
}

function unitValue(leg: Leg, market: Market, spot: number, horizon: number) {
  if (leg.kind === 'stock') return spot
  const T = Math.max(0, leg.dte - horizon) / 365
  if (T <= 1e-8) {
    return leg.kind === 'call' ? Math.max(spot - leg.strike, 0) : Math.max(leg.strike - spot, 0)
  }
  return bsGreeks({
    S: spot,
    K: leg.strike,
    T,
    sigma: market.iv,
    r: market.r,
    q: market.q,
    kind: leg.kind,
  }).price
}

export function pnlAt(legs: Leg[], market: Market, spot: number, horizon: number) {
  return legs.reduce((sum, leg) => {
    return sum + signOf(leg) * leg.qty * (unitValue(leg, market, spot, horizon) - leg.entry)
  }, 0)
}

export function spotGrid(legs: Leg[], spot: number, n = 160) {
  const anchors = legs.filter((leg) => leg.kind !== 'stock' && leg.strike > 0).map((leg) => leg.strike)
  const base = anchors.length ? anchors : [spot]
  const lo = Math.max(0, Math.min(spot * 0.72, ...base.map((k) => k * 0.82)))
  const hi = Math.max(spot * 1.28, ...base.map((k) => k * 1.18), lo + 1)
  const xs: number[] = []
  for (let i = 0; i <= n; i++) xs.push(lo + ((hi - lo) * i) / n)
  return xs
}

function slopeUp(legs: Leg[]) {
  return legs.reduce((sum, leg) => {
    if (leg.kind === 'put') return sum
    return sum + signOf(leg) * leg.qty
  }, 0)
}

function slopeDown(legs: Leg[]) {
  return legs.reduce((sum, leg) => {
    if (leg.kind === 'call') return sum
    if (leg.kind === 'stock') return sum + signOf(leg) * leg.qty
    return sum - signOf(leg) * leg.qty
  }, 0)
}

function portfolioGreeks(legs: Leg[], market: Market): Greeks {
  const greeks: Greeks = { delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 }
  for (const leg of legs) {
    const k = signOf(leg) * leg.qty
    if (leg.kind === 'stock') {
      greeks.delta += k
      continue
    }
    const T = Math.max(0, leg.dte - market.daysForward) / 365
    const bg = bsGreeks({
      S: market.spot,
      K: leg.strike,
      T,
      sigma: market.iv,
      r: market.r,
      q: market.q,
      kind: leg.kind,
    })
    greeks.delta += k * bg.delta
    greeks.gamma += k * bg.gamma
    greeks.vega += (k * bg.vega) / 100
    greeks.theta += (k * bg.theta) / 365
    greeks.rho += (k * bg.rho) / 100
  }
  return greeks
}

function profitProbability(legs: Leg[], market: Market) {
  const dtes = legs.filter((leg) => leg.kind !== 'stock').map((leg) => leg.dte)
  if (!dtes.length || mixedExpiry(legs)) return null
  const horizon = dtes[0]
  const T = Math.max(0, horizon - market.daysForward) / 365
  if (T < 1e-6) return pnlAt(legs, market, market.spot, horizon) > 0 ? 1 : 0
  const sigma = Math.max(market.iv, 1e-4)
  const mean = Math.log(Math.max(market.spot, 1e-4)) + (market.r - market.q - 0.5 * sigma * sigma) * T
  const sd = sigma * Math.sqrt(T)
  const lo = Math.max(0.01, Math.exp(mean - 5 * sd))
  const hi = Math.exp(mean + 5 * sd)
  const n = 480
  let win = 0
  let tot = 0
  for (let i = 0; i <= n; i++) {
    const s = lo + ((hi - lo) * i) / n
    const z = (Math.log(s) - mean) / sd
    const dens = Math.exp(-0.5 * z * z) / (s * sd * Math.sqrt(2 * Math.PI))
    const w = dens * ((hi - lo) / n)
    tot += w
    if (pnlAt(legs, market, s, horizon) > 0) win += w
  }
  return tot > 0 ? win / tot : null
}

const ZERO_GREEKS: Greeks = { delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 }

export function summarize(legs: Leg[], market: Market): Summary {
  if (!legs.length) {
    return {
      mtm: 0,
      atExpiry: 0,
      maxProfit: 0,
      maxLoss: 0,
      breakevens: [],
      net: 0,
      hasStock: false,
      greeks: ZERO_GREEKS,
      pop: null,
      openUpside: 'flat',
      risk: 'capped',
      mixedExpiry: false,
    }
  }
  const horizon = nearestExpiry(legs)
  const net = legs.reduce((sum, leg) => sum + signOf(leg) * leg.entry * leg.qty, 0)
  const slope = slopeUp(legs)
  const downSlope = slopeDown(legs)
  const openUpside = slope > 0.05 ? 'profit' : slope < -0.05 ? 'loss' : 'flat'
  const risk: PositionRisk = openUpside === 'loss' ? 'unlimited' : downSlope > 0.05 ? 'stock-down' : 'capped'
  const strikes = legs.filter((leg) => leg.kind !== 'stock').map((leg) => leg.strike)
  const high = Math.max(market.spot * 4, ...(strikes.length ? strikes.map((k) => k * 3) : [market.spot * 4]), 1)
  const n = 800
  let maxProfit = -Infinity
  let maxLoss = Infinity
  const samples: { s: number; y: number }[] = []
  for (let i = 0; i <= n; i++) {
    const s = (high * i) / n
    const y = pnlAt(legs, market, s, horizon)
    samples.push({ s, y })
    if (y > maxProfit) maxProfit = y
    if (y < maxLoss) maxLoss = y
  }
  if (openUpside === 'profit') maxProfit = Infinity
  if (openUpside === 'loss') maxLoss = -Infinity

  const breakevens: number[] = []
  const eps = 1e-6
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]
    const b = samples[i]
    if ((a.y < -eps && b.y > eps) || (a.y > eps && b.y < -eps)) {
      const t = a.y / (a.y - b.y)
      breakevens.push(a.s + t * (b.s - a.s))
    } else if (Math.abs(a.y) <= eps && Math.abs(b.y) > eps) {
      const prev = i >= 2 ? samples[i - 2].y : 0
      if ((prev < -eps && b.y > eps) || (prev > eps && b.y < -eps)) {
        breakevens.push(a.s)
      }
    }
  }
  const compact: number[] = []
  for (const be of breakevens) {
    if (!compact.length || Math.abs(be - compact[compact.length - 1]) > 0.35) compact.push(be)
  }

  return {
    mtm: pnlAt(legs, market, market.spot, market.daysForward),
    atExpiry: pnlAt(legs, market, market.spot, horizon),
    maxProfit,
    maxLoss,
    breakevens: compact,
    net,
    hasStock: legs.some((leg) => leg.kind === 'stock'),
    greeks: portfolioGreeks(legs, market),
    pop: profitProbability(legs, market),
    openUpside,
    risk,
    mixedExpiry: mixedExpiry(legs),
  }
}
