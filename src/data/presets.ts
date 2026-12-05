import { bsPrice } from '../lib/math'
import { ASSUMPTIONS } from '../lib/market'
import { round2 } from '../lib/format'
import type { Kind, Leg, Side } from '../lib/types'

export type LegDraft = Omit<Leg, 'id'>

export type Preset = {
  id: string
  name: string
  group: string
  blurb: string
  chapter: string
  legs: LegDraft[]
}

const { spot, iv, r, q } = ASSUMPTIONS

function opt(side: Side, kind: Kind, strike: number, dte: number, qty = 1): LegDraft {
  const entry = round2(
    bsPrice({
      S: spot,
      K: strike,
      T: dte / 365,
      sigma: iv,
      r,
      q,
      kind: kind === 'stock' ? 'call' : kind,
    }),
  )
  return { side, kind, strike, dte, qty, entry }
}

function stock(side: Side, qty = 1): LegDraft {
  return { side, kind: 'stock', strike: 0, dte: 0, qty, entry: spot }
}

export const PRESETS: Preset[] = [
  {
    id: 'long-call',
    name: '买入看涨',
    group: '方向',
    blurb: '用有限的权利金，换一段上方的涨幅。跌破行权价就只剩这点学费。',
    chapter: '主题对应：买入看涨',
    legs: [opt('long', 'call', 100, 45)],
  },
  {
    id: 'long-put',
    name: '买入看跌',
    group: '方向',
    blurb: '看跌，或者给已有的风险买一份下跌保险。亏损停在权利金。',
    chapter: '主题对应：买入看跌',
    legs: [opt('long', 'put', 100, 45)],
  },
  {
    id: 'covered-call',
    name: '备兑看涨',
    group: '收益',
    blurb: '持有股票，卖出更高行权价的看涨。权利金是你卖掉的那段涨幅的价钱。',
    chapter: '主题对应：卖出备兑看涨',
    legs: [stock('long'), opt('short', 'call', 105, 45)],
  },
  {
    id: 'protective-put',
    name: '保护性看跌',
    group: '收益',
    blurb: '股票还留着，另买一份看跌。地板以下的亏损由看跌接住，保险费是成本。',
    chapter: '主题对应：持有股票并买入看跌',
    legs: [stock('long'), opt('long', 'put', 95, 45)],
  },
  {
    id: 'collar',
    name: '领圈',
    group: '收益',
    blurb: '有股票，买看跌，再卖更高的看涨。两端都封住，保险费常被看涨抵掉一部分。',
    chapter: '主题对应：领圈',
    legs: [stock('long'), opt('long', 'put', 95, 45), opt('short', 'call', 105, 45)],
  },
  {
    id: 'naked-call',
    name: '裸卖看涨',
    group: '收益',
    blurb: '只收权利金，没有股票顶着。价格涨穿之后，亏损没有上限。',
    chapter: '主题对应：卖出裸看涨',
    legs: [opt('short', 'call', 105, 45)],
  },
  {
    id: 'short-put',
    name: '卖出看跌',
    group: '收益',
    blurb: '承诺在更低的价格买入。跌到行权价以下，你就是那个买主。',
    chapter: '主题对应：卖出看跌',
    legs: [opt('short', 'put', 95, 45)],
  },
  {
    id: 'bull-call',
    name: '牛市看涨价差',
    group: '价差',
    blurb: '买低行权价看涨，卖高行权价看涨。少付权利金，也把上方封顶。',
    chapter: '主题对应：看涨牛市价差',
    legs: [opt('long', 'call', 95, 45), opt('short', 'call', 105, 45)],
  },
  {
    id: 'bear-call',
    name: '熊市看涨价差',
    group: '价差',
    blurb: '卖低行权价看涨，买高行权价看涨。收一笔净权利金，亏损停在两条行权价的宽度。',
    chapter: '主题对应：看涨熊市价差',
    legs: [opt('short', 'call', 95, 45), opt('long', 'call', 105, 45)],
  },
  {
    id: 'bull-put',
    name: '牛市看跌价差',
    group: '价差',
    blurb: '卖较高行权价的看跌，买更低的看跌。温和看涨时把权利金留下，下跌有底。',
    chapter: '主题对应：看跌牛市价差',
    legs: [opt('short', 'put', 105, 45), opt('long', 'put', 95, 45)],
  },
  {
    id: 'bear-put',
    name: '熊市看跌价差',
    group: '价差',
    blurb: '买高行权价看跌，卖低行权价看跌。比单买看跌便宜，跌穿下沿就不再多赚。',
    chapter: '主题对应：看跌熊市价差',
    legs: [opt('long', 'put', 105, 45), opt('short', 'put', 95, 45)],
  },
  {
    id: 'long-straddle',
    name: '买入跨式',
    group: '波动',
    blurb: '同一行权价同时买看涨和看跌。不猜方向，赌它走得够远，或波动率先涨。',
    chapter: '主题对应：买入跨式价差',
    legs: [opt('long', 'call', 100, 45), opt('long', 'put', 100, 45)],
  },
  {
    id: 'short-straddle',
    name: '卖出跨式',
    group: '波动',
    blurb: '两边都卖。价格停在附近就吃时间价值，走远了两侧都没有底。',
    chapter: '主题对应：卖出跨式价差',
    legs: [opt('short', 'call', 100, 45), opt('short', 'put', 100, 45)],
  },
  {
    id: 'long-strangle',
    name: '买入宽跨式',
    group: '波动',
    blurb: '买虚值看涨加虚值看跌。比跨式便宜，也要走得更远才回本。',
    chapter: '主题对应：买入宽跨式价差',
    legs: [opt('long', 'call', 105, 45), opt('long', 'put', 95, 45)],
  },
  {
    id: 'short-strangle',
    name: '卖出宽跨式',
    group: '波动',
    blurb: '卖两侧虚值。盈利区间比跨式宽，一旦突破，亏损同样没有上限。',
    chapter: '主题对应：卖出宽跨式价差',
    legs: [opt('short', 'call', 105, 45), opt('short', 'put', 95, 45)],
  },
  {
    id: 'butterfly',
    name: '蝶式价差',
    group: '波动',
    blurb: '买两翼、卖两倍中间。便宜地赌到期停在中间，两边亏损有限。',
    chapter: '主题对应：蝶式价差',
    legs: [opt('long', 'call', 90, 45), opt('short', 'call', 100, 45, 2), opt('long', 'call', 110, 45)],
  },
  {
    id: 'iron-condor',
    name: '铁鹰',
    group: '波动',
    blurb: '卖出一个宽跨式，再用更远的看涨和看跌把两侧亏损封死。',
    chapter: '主题对应：铁鹰式价差',
    legs: [
      opt('short', 'put', 95, 45),
      opt('long', 'put', 90, 45),
      opt('short', 'call', 105, 45),
      opt('long', 'call', 110, 45),
    ],
  },
  {
    id: 'calendar',
    name: '跨期价差',
    group: '时间',
    blurb: '卖近月、买远月、同一行权价。近月到期时若价格还在附近，通常最舒服。',
    chapter: '主题对应：跨期价差',
    legs: [opt('short', 'call', 100, 30), opt('long', 'call', 100, 90)],
  },
  {
    id: 'diagonal',
    name: '对角价差',
    group: '时间',
    blurb: '买更远、行权价更低的看涨，卖更近、行权价更高的看涨。时间和方向都沾一点。',
    chapter: '主题对应：对角价差',
    legs: [opt('long', 'call', 100, 90), opt('short', 'call', 105, 30)],
  },
  {
    id: 'ratio-call',
    name: '看涨比率',
    group: '时间',
    blurb: '买 1 手，卖 2 手更高行权价。中间有一段盈利，上方没有底。',
    chapter: '主题对应：看涨比率价差',
    legs: [opt('long', 'call', 100, 45), opt('short', 'call', 105, 45, 2)],
  },
  {
    id: 'synthetic-long',
    name: '合成股票多头',
    group: '合成',
    blurb: '买入看涨、卖出同行权价看跌。到期形状接近持股，差别来自利率、股息和提前行权。',
    chapter: '主题对应：合成股票',
    legs: [opt('long', 'call', 100, 45), opt('short', 'put', 100, 45)],
  },
]

export function presetById(id: string) {
  return PRESETS.find((preset) => preset.id === id)
}

export function materialize(preset: Preset): Leg[] {
  return preset.legs.map((leg, index) => ({ ...leg, id: `${preset.id}-${index}` }))
}

export const PRESET_GROUPS = [...new Set(PRESETS.map((preset) => preset.group))]
