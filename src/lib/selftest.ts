import assert from 'node:assert/strict'
import { materialize, PRESETS, presetById, RISK_META } from '../data/presets.ts'
import { recommend, type Stance } from '../data/decide.ts'
import { DEFAULT_MARKET } from './market.ts'
import { bsGreeks, normCdf } from './math.ts'
import { breakevenLabelLayout, optionStrikes, pnlAt, spotFromChartX, summarize, switchLegKind } from './position.ts'
import { boundUsd, parseBoldSegments, signedUsd, tooltipWidth, usd } from './format.ts'
import { computeGreeksScenarios, GREEKS_PRESETS } from './greeksScenarios.ts'
import { filterGlossary, GLOSSARY } from '../data/glossary.ts'
import { LESSONS, PARTS, resolveLessonId } from '../data/lessons.ts'
import { QUIZ } from '../data/quiz.ts'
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
  assert.ok(['capped', 'stock-down', 'unlimited'].includes(preset.risk), `${preset.id} missing risk`)
  assert.ok(!preset.blurb.includes('主题对应') && !preset.blurb.includes('没有底'), `${preset.id} copy check`)
  if (summary.openUpside === 'loss') {
    assert.equal(preset.risk, 'unlimited', `${preset.id} has open upside loss so must be marked unlimited`)
  }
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

// switchLegKind tests (bug fix: switching stock/call/put resets strike, dte, entry cleanly)
const stockLeg: Leg = { id: 'l1', side: 'long', kind: 'stock', qty: 1, strike: 0, entry: 100, dte: 0 }
const switchedToCall = switchLegKind(stockLeg, 'call', DEFAULT_MARKET)
assert.equal(switchedToCall.kind, 'call')
assert.equal(switchedToCall.strike, 100)
assert.equal(switchedToCall.dte, 45)
assert.ok(switchedToCall.entry > 3 && switchedToCall.entry < 4.5, `call entry ${switchedToCall.entry}`)

const switchedToPut = switchLegKind(switchedToCall, 'put', DEFAULT_MARKET)
assert.equal(switchedToPut.kind, 'put')
assert.equal(switchedToPut.strike, 100)
assert.equal(switchedToPut.dte, 45)
assert.ok(switchedToPut.entry > 2.5 && switchedToPut.entry < 4, `put entry ${switchedToPut.entry}`)
assert.notEqual(switchedToPut.entry, switchedToCall.entry)

const switchedBackStock = switchLegKind(switchedToPut, 'stock', { ...DEFAULT_MARKET, spot: 112.5 })
assert.equal(switchedBackStock.kind, 'stock')
assert.equal(switchedBackStock.strike, 0)
assert.equal(switchedBackStock.dte, 0)
assert.equal(switchedBackStock.entry, 112.5)

// optionStrikes deduplication & sorting
const ic = materialize(presetById('iron-condor')!)
assert.deepEqual(optionStrikes(ic), [90, 95, 105, 110])
assert.deepEqual(optionStrikes(covered), [105])

// tooltipWidth scales dynamically to avoid clipping 100-share strings
const wideTip = tooltipWidth(['标的 115.5', '到期 +1250.00 · 当前 +842.50'])
assert.ok(wideTip >= 210, `expected tooltip width >= 210, got ${wideTip}`)

// Greeks scenarios: Scenario 5 (price +2, IV -15pt) must genuinely lose money on ATM 45d and pre-earnings presets
assert.equal(GREEKS_PRESETS.length, 4)
const atmPreset = GREEKS_PRESETS[0]
const earningsPreset = GREEKS_PRESETS[1]
const atmScenarios = computeGreeksScenarios(
  { spot: atmPreset.spot, strike: atmPreset.strike, dte: atmPreset.dte, iv: atmPreset.iv, r: DEFAULT_MARKET.r, q: 0, kind: 'call' },
  'long',
  100,
)
assert.equal(atmScenarios.length, 5)
const atmCrush = atmScenarios.find((s) => s.id === 'up-iv-crush')!
assert.ok(atmCrush.pnl < -30, `expected ATM 45d up+IV crush to lose > 30 per lot, got ${atmCrush.pnl}`)

const earnScenarios = computeGreeksScenarios(
  { spot: earningsPreset.spot, strike: earningsPreset.strike, dte: earningsPreset.dte, iv: earningsPreset.iv, r: DEFAULT_MARKET.r, q: 0, kind: 'call' },
  'long',
  100,
)
const earnCrush = earnScenarios.find((s) => s.id === 'up-iv-crush')!
assert.ok(earnCrush.pnl < -50, `expected pre-earnings up+IV crush to lose > 50 per lot, got ${earnCrush.pnl}`)

// Glossary integrity and search
assert.ok(GLOSSARY.length >= 16, `expected >= 16 glossary terms, got ${GLOSSARY.length}`)
const termIds = new Set(GLOSSARY.map((g) => g.id))
assert.equal(termIds.size, GLOSSARY.length, 'glossary ids must be unique')
for (const entry of GLOSSARY) {
  assert.ok(entry.term.trim().length > 0 && entry.plain.trim().length > 8 && entry.example.trim().length > 6, entry.id)
}
assert.ok(filterGlossary('iv').some((g) => g.id === 'iv'))
assert.ok(filterGlossary('行权').length >= 1)
assert.equal(filterGlossary('').length, GLOSSARY.length)

// 12-lesson curriculum, legacy ID mapping, and Lesson 8 equivalence math check
assert.equal(PARTS.length, 4)
assert.equal(LESSONS.length, 13)
assert.ok(LESSONS.some((l) => l.id === 'leaps-call'), 'missing leaps-call lesson')
assert.equal(PRESETS.length, 23)
assert.ok(presetById('leaps-call')?.legs[0].dte === 365, 'leaps-call preset must be 365d')
const pmccPreset = presetById('pmcc')
assert.ok(pmccPreset && pmccPreset.risk === 'capped', 'pmcc preset must exist and be capped')
const pmccSum = summarize(materialize(pmccPreset!), DEFAULT_MARKET)
assert.ok(80 + pmccSum.net < 105, `PMCC golden rule violated: 80 + ${pmccSum.net} >= 105`)
assert.ok(GREEKS_PRESETS.some((p) => p.dte >= 365), 'GreeksBench should include a 365d+ LEAPS preset')
assert.ok(filterGlossary('leaps').some((g) => g.id === 'leaps'))
assert.ok(filterGlossary('pmcc').some((g) => g.id === 'pmcc'))
assert.equal(resolveLessonId('what-is'), 'what-is')
assert.equal(resolveLessonId('naked-call'), 'verticals')
assert.equal(resolveLessonId('collar'), 'protective-put')
assert.equal(resolveLessonId('black-scholes'), 'price-drivers')
assert.equal(resolveLessonId('does-not-exist'), undefined)

const lessonCheckAnswers = new Set<number>()
for (const lesson of LESSONS) {
  assert.ok(presetById(lesson.preset), `missing preset ${lesson.preset} in ${lesson.id}`)
  assert.ok(lesson.summary.trim().length > 8, `missing summary in ${lesson.id}`)
  assert.ok(lesson.example.lines.length >= 2 && lesson.example.result.trim().length > 4, `missing example in ${lesson.id}`)
  assert.ok(lesson.tryTasks.length >= 2, `need >= 2 tryTasks in ${lesson.id}`)
  assert.ok(lesson.check.answer >= 0 && lesson.check.answer < lesson.check.choices.length, lesson.id)
  lessonCheckAnswers.add(lesson.check.answer)
  for (const extra of lesson.also ?? []) {
    assert.ok(presetById(extra), `missing also preset ${extra} in ${lesson.id}`)
  }
}
assert.ok(lessonCheckAnswers.size >= 2, 'lesson check answers should vary across lessons')

const eqLesson = LESSONS.find((l) => l.id === 'equivalent')!
assert.ok(eqLesson && eqLesson.comparePairs && eqLesson.comparePairs.length === 2)
for (const pair of eqLesson.comparePairs) {
  const m = { ...DEFAULT_MARKET, ...pair.marketOverride }
  const baseLegs: Leg[] = pair.baseLegs.map((l, i) => ({ ...l, id: `b-${i}` }))
  const cmpLegs: Leg[] = pair.compareLegs.map((l, i) => ({ ...l, id: `c-${i}` }))
  for (const s of [70, 90, 100, 110, 130]) {
    const y1 = pnlAt(baseLegs, m, s, 45)
    const y2 = pnlAt(cmpLegs, m, s, 45)
    assert.ok(Math.abs(y1 - y2) < 0.06, `${pair.label} mismatch at ${s}: ${y1} vs ${y2}`)
  }
}

// 16-question scenario quiz: balanced answer distribution & valid lesson/preset links
assert.equal(QUIZ.length, 16)
assert.ok(QUIZ.some((q) => q.lessonId === 'leaps-call'), 'quiz should include a LEAPS question')
const quizIds = new Set(QUIZ.map((q) => q.id))
assert.equal(quizIds.size, QUIZ.length, 'quiz ids must be unique')
const answerCounts = [0, 0, 0]
for (const q of QUIZ) {
  assert.equal(q.choices.length, 3, `${q.id} should have 3 choices`)
  assert.ok(q.answer >= 0 && q.answer < 3, `${q.id} answer out of bounds`)
  answerCounts[q.answer]++
  assert.ok(LESSONS.some((l) => l.id === q.lessonId), `${q.id} invalid lessonId ${q.lessonId}`)
  if (q.presetId) assert.ok(presetById(q.presetId), `${q.id} invalid presetId ${q.presetId}`)
}
assert.ok(
  answerCounts[0] >= 5 && answerCounts[1] >= 5 && answerCounts[2] >= 5,
  `quiz answers must be evenly distributed, got ${JSON.stringify(answerCounts)}`,
)

// --- Final-review regression tests (Critical & Important fixes) ---

// #1: Inline bold parser strips ** cleanly and all lessons have balanced **
const boldSegs = parseBoldSegments('前面**重点词**后面')
assert.deepEqual(boldSegs, [
  { text: '前面', bold: false },
  { text: '重点词', bold: true },
  { text: '后面', bold: false },
])
for (const lesson of LESSONS) {
  for (const sec of lesson.sections) {
    for (const para of sec.p) {
      const segs = parseBoldSegments(para)
      for (const seg of segs) {
        assert.ok(!seg.text.includes('**'), `unbalanced ** in ${lesson.id}: ${para}`)
      }
    }
  }
}

// #2: Frozen drag range never runs away exponentially at right edge (t = 0.85)
let draggedSpot = 100
const frozenLo = 72
const frozenHi = 128
for (let i = 0; i < 15; i++) {
  draggedSpot = spotFromChartX(68 + 0.85 * (800 - 68 - 20), 68, 20, 800, frozenLo, frozenHi)
}
assert.ok(Math.abs(draggedSpot - (frozenLo + 0.85 * (frozenHi - frozenLo))) < 1e-6, `drag runaway: ${draggedSpot}`)

// #4: GreeksBench short-option & boundary explanations must be financially accurate
const shortPutScen = computeGreeksScenarios(
  { spot: 100, strike: 100, dte: 45, iv: 0.25, r: 0.03, q: 0, kind: 'put' },
  'short',
  100,
)
assert.ok(!shortPutScen.find((s) => s.id === 'spot-up-5')!.explain.includes('越涨赚得越快'))
assert.ok(!shortPutScen.find((s) => s.id === 'up-iv-crush')!.explain.includes('不利的价格波动'))

const shortCallScen = computeGreeksScenarios(
  { spot: 100, strike: 100, dte: 45, iv: 0.25, r: 0.03, q: 0, kind: 'call' },
  'short',
  100,
)
assert.ok(!shortCallScen.find((s) => s.id === 'spot-down-5')!.explain.includes('加速'))

const lowIvLongCall = computeGreeksScenarios(
  { spot: 100, strike: 100, dte: 45, iv: 0.05, r: 0.03, q: 0, kind: 'call' },
  'long',
  100,
)
assert.ok(!lowIvLongCall.find((s) => s.id === 'iv-drop-15')!.explain.includes('卖方'))

const deepItmLongPut = computeGreeksScenarios(
  { spot: 80, strike: 120, dte: 180, iv: 0.2, r: 0.05, q: 0, kind: 'put' },
  'long',
  100,
)
assert.ok(!deepItmLongPut.find((s) => s.id === 'pass-7d')!.explain.includes('卖方'))

// #5: Lesson numerical & copy consistency
const l3 = LESSONS.find((l) => l.id === 'price-drivers')!
assert.equal(l3.table!.rows.length, 5)
assert.ok(l3.table!.caption.includes('五个'), `L3 caption mismatch: ${l3.table!.caption}`)
const l7 = LESSONS.find((l) => l.id === 'verticals')!
assert.ok(!l7.tryTasks.some((t) => t.takeaway.includes('5.14')), 'L7 should use 4.99 not 5.14')
assert.ok(eqLesson.comparePairs!.every((p) => p.tryTasks && p.tryTasks.length >= 2), 'L8 pairs need pair-specific tryTasks')
assert.ok(!presetById('long-straddle')!.blurb.includes('两倍成本'))
const l1 = LESSONS.find((l) => l.id === 'what-is')!
assert.ok(!l1.example.lines.some((line) => line.includes('翻倍')))
const l5 = LESSONS.find((l) => l.id === 'protective-put')!
assert.ok(!l5.tryTasks.some((t) => t.takeaway.includes('腰斩')))

// #6: Put S=0 pricing, remaining-time POP, flat-zero breakeven dedup
const putAtZero = bsGreeks({ S: 0, K: 100, T: 90 / 365, sigma: 0.25, r: 0.03, q: 0, kind: 'put' })
assert.ok(Math.abs(putAtZero.price - 100 * Math.exp(-0.03 * (90 / 365))) < 1e-6, `putAtZero=${putAtZero.price}`)
const putCalendar: Leg[] = [
  { id: 'sp', side: 'short', kind: 'put', qty: 1, strike: 100, entry: 2.75, dte: 30 },
  { id: 'lp', side: 'long', kind: 'put', qty: 1, strike: 100, entry: 4.59, dte: 90 },
]
const putCalSum = summarize(putCalendar, DEFAULT_MARKET)
assert.ok(putCalSum.maxLoss > -5, `put calendar maxLoss should not explode at S=0, got ${putCalSum.maxLoss}`)

const otmCall: Leg[] = [{ id: 'oc', side: 'long', kind: 'call', qty: 1, strike: 105, entry: 1.74, dte: 45 }]
const popDay0 = summarize(otmCall, DEFAULT_MARKET).pop!
const popDay43 = summarize(otmCall, { ...DEFAULT_MARKET, daysForward: 43 }).pop!
const popDay45 = summarize(otmCall, { ...DEFAULT_MARKET, daysForward: 45 }).pop!
assert.ok(popDay43 < popDay0 * 0.5, `POP should shrink near expiry: day0=${popDay0} day43=${popDay43}`)
assert.equal(popDay45, 0)

const zeroEntryCall: Leg[] = [{ id: 'zc', side: 'long', kind: 'call', qty: 1, strike: 100, entry: 0, dte: 45 }]
assert.ok(summarize(zeroEntryCall, DEFAULT_MARKET).breakevens.length <= 2, 'flat zero plateau must not flood breakevens')

// #7: Dynamic risk classification & switchLegKind with daysForward >= 45
assert.equal(summarize(materialize(presetById('long-call')!), DEFAULT_MARKET).risk, 'capped')
assert.equal(summarize(materialize(presetById('synthetic-long')!), DEFAULT_MARKET).risk, 'stock-down')
assert.equal(summarize(materialize(presetById('covered-call')!), DEFAULT_MARKET).risk, 'stock-down')
assert.equal(summarize(materialize(presetById('covered-call')!).slice(1), DEFAULT_MARKET).risk, 'unlimited')
assert.equal(summarize(materialize(presetById('bull-call')!).slice(1), DEFAULT_MARKET).risk, 'unlimited')

const lateSwitched = switchLegKind(stockLeg, 'call', { ...DEFAULT_MARKET, daysForward: 50 })
assert.ok(lateSwitched.dte > 50 && lateSwitched.entry > 1, `late switch gave dte=${lateSwitched.dte} entry=${lateSwitched.entry}`)

// --- Polish pass regression tests (USD unification, risk badge, BE label layout) ---

// USD formatters
assert.equal(usd(100, 0), '$100')
assert.equal(usd(3.5, 2), '$3.50')
assert.equal(signedUsd(3.5), '+$3.50')
assert.equal(signedUsd(-3.5), '-$3.50')
assert.equal(signedUsd(-0.001), '$0.00')
assert.equal(boundUsd(Infinity), '不封顶')
assert.equal(boundUsd(-Infinity), '亏损无上限')
assert.equal(boundUsd(-4.99), '-$4.99')

// Risk badge wording
assert.equal(RISK_META['stock-down'].label, '承担正股下行风险')

// Slope-aware breakeven label placement avoids overlapping payoff lines
const leftWingBe = breakevenLabelLayout(300, 200, 1, 68, 780)
assert.equal(leftWingBe.anchor, 'end')
assert.ok(leftWingBe.x < 300 && leftWingBe.y < 200)
const rightWingBe = breakevenLabelLayout(500, 200, -1, 68, 780)
assert.equal(rightWingBe.anchor, 'start')
assert.ok(rightWingBe.x > 500 && rightWingBe.y < 200)
const nearLeftEdgeBe = breakevenLabelLayout(90, 200, 1, 68, 780)
assert.equal(nearLeftEdgeBe.anchor, 'start')

// Global USD copy check across all content datasets (no stray RMB 元 / 块钱 / 几毛 / 几分钱)
const rmbPat = /(?<!美)元|块钱|几毛|几分钱/
const contentStrings: [string, string][] = []
for (const g of GLOSSARY) contentStrings.push([`glossary:${g.id}`, `${g.term} ${g.plain} ${g.example}`])
for (const p of PRESETS) contentStrings.push([`preset:${p.id}`, `${p.name} ${p.blurb}`])
for (const q of QUIZ) contentStrings.push([`quiz:${q.id}`, `${q.prompt} ${q.choices.join(' ')} ${q.why}`])
for (const gp of GREEKS_PRESETS) contentStrings.push([`gpreset:${gp.id}`, `${gp.label} ${gp.note}`])
for (const sc of atmScenarios) contentStrings.push([`gscen:${sc.id}`, `${sc.title} ${sc.explain}`])
for (const l of LESSONS) {
  const parts = [
    l.title,
    l.summary,
    l.pitfall,
    l.example.title,
    ...l.example.lines,
    l.example.result,
    l.check.q,
    ...l.check.choices,
    l.check.why,
    ...l.tryTasks.map((t) => `${t.label} ${t.takeaway}`),
    ...(l.comparePairs ?? []).flatMap((cp) => [cp.label, cp.baseLabel, cp.compareLabel, cp.insight, ...cp.tryTasks.map((t) => `${t.label} ${t.takeaway}`)]),
    ...l.sections.flatMap((s) => [s.h, ...s.p]),
  ]
  contentStrings.push([`lesson:${l.id}`, parts.join('\n')])
}
for (const [src, text] of contentStrings) {
  const m = text.match(rmbPat)
  assert.ok(!m, `stray RMB unit "${m?.[0]}" in ${src}`)
}

console.log('selftest ok', { call: call.price.toFixed(4), delta: call.delta.toFixed(4) })
