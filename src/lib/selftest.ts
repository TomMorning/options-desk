import assert from 'node:assert/strict'
import { materialize, PRESETS, presetById } from '../data/presets.ts'
import { recommend, type Stance } from '../data/decide.ts'
import { DEFAULT_MARKET } from './market.ts'
import { bsGreeks, normCdf } from './math.ts'
import { pnlAt, summarize } from './position.ts'
import type { Leg } from './types.ts'

assert.ok(Math.abs(normCdf(0) - 0.5) < 1e-6)
assert.ok(Math.abs(normCdf(1.96) - 0.975) < 2e-3)

const call = bsGreeks({ S: 100, K: 100, T: 1, sigma: 0.2, r: 0.05, q: 0, kind: 'call' })
const put = bsGreeks({ S: 100, K: 100, T: 1, sigma: 0.2, r: 0.05, q: 0, kind: 'put' })
const parity = call.price - put.price
const rhs = 100 - 100 * Math.exp(-0.05)
assert.ok(Math.abs(parity - rhs) < 1e-6, `parity ${parity} vs ${rhs}`)
assert.ok(call.price > 10 && call.price < 11, `call ${call.price}`)
assert.ok(call.delta > 0.5 && call.delta < 0.75)

const covered: Leg[] = [
  { id: 's', side: 'long', kind: 'stock', qty: 1, strike: 0, entry: 100, dte: 0 },
  { id: 'c', side: 'short', kind: 'call', qty: 1, strike: 105, entry: 3, dte: 30 },
]
assert.ok(Math.abs(pnlAt(covered, DEFAULT_MARKET, 97, 30)) < 1e-9)
assert.ok(Math.abs(pnlAt(covered, DEFAULT_MARKET, 120, 30) - 8) < 1e-9)
const coveredSum = summarize(covered, DEFAULT_MARKET)
assert.equal(coveredSum.openUpside, 'flat')
assert.ok(Math.abs(coveredSum.maxProfit - 8) < 0.25)
assert.ok(coveredSum.breakevens.some((be) => Math.abs(be - 97) < 0.35))

const longCall: Leg[] = [
  { id: 'c', side: 'long', kind: 'call', qty: 1, strike: 100, entry: 5, dte: 30 },
]
const callSum = summarize(longCall, DEFAULT_MARKET)
assert.equal(callSum.openUpside, 'profit')
assert.equal(callSum.maxProfit, Infinity)
assert.ok(Math.abs(callSum.maxLoss + 5) < 0.25)
assert.ok(callSum.breakevens.some((be) => Math.abs(be - 105) < 0.35))

const naked = materialize(presetById('naked-call')!)
const nakedSum = summarize(naked, DEFAULT_MARKET)
assert.equal(nakedSum.maxLoss, -Infinity)
assert.ok(nakedSum.maxProfit > 0 && nakedSum.maxProfit < 20)

for (const preset of PRESETS) {
  const summary = summarize(materialize(preset), DEFAULT_MARKET)
  assert.ok(Number.isFinite(summary.mtm), preset.id)
  assert.ok(Math.abs(summary.mtm) < 0.35, `${preset.id} mtm ${summary.mtm}`)
  assert.ok(Number.isFinite(summary.greeks.delta), preset.id)
}

assert.ok(summarize(materialize(presetById('calendar')!), DEFAULT_MARKET).greeks.vega > 0)
assert.ok(summarize(materialize(presetById('butterfly')!), DEFAULT_MARKET).greeks.vega < 0)
assert.ok(summarize(materialize(presetById('long-straddle')!), DEFAULT_MARKET).greeks.vega > 0)
assert.ok(summarize(materialize(presetById('iron-condor')!), DEFAULT_MARKET).greeks.vega < 0)

const bull = materialize(presetById('bull-call')!)
const bullSum = summarize(bull, DEFAULT_MARKET)
const width = 10
assert.ok(Math.abs(bullSum.maxLoss + bullSum.net) < 0.3)
assert.ok(Math.abs(bullSum.maxProfit - (width - bullSum.net)) < 0.3)

const openIds = new Set([
  'naked-call',
  'short-put',
  'short-straddle',
  'short-strangle',
  'ratio-call',
  'synthetic-long',
  'covered-call',
])
const views = ['up', 'down', 'flat'] as const
const moves = ['mild', 'violent'] as const
const vols = ['sell', 'buy', 'skip'] as const
const risks = ['capped', 'open'] as const
const holds = ['cash', 'shares'] as const
for (const view of views) {
  for (const move of moves) {
    for (const vol of vols) {
      for (const risk of risks) {
        for (const book of holds) {
          const stance: Stance = { view, move, vol, risk, holds: book }
          const plan = recommend(stance)
          assert.ok(plan.ids.length >= 1 && plan.ids.length <= 3)
          assert.ok(plan.note.length > 12)
          for (const id of plan.ids) {
            assert.ok(presetById(id), id)
            if (risk === 'capped') {
              assert.ok(!openIds.has(id), `${id} ${JSON.stringify(stance)}`)
            }
          }
        }
      }
    }
  }
}

const condor = recommend({ view: 'flat', move: 'mild', vol: 'sell', risk: 'capped', holds: 'cash' })
assert.equal(condor.ids[0], 'iron-condor')
const violent = recommend({ view: 'flat', move: 'violent', vol: 'sell', risk: 'capped', holds: 'cash' })
assert.equal(violent.ids[0], 'long-straddle')
assert.ok(violent.caution)

console.log('selftest ok', { call: call.price.toFixed(4), delta: call.delta.toFixed(4) })
