import { round2 } from '../lib/format'
import { ASSUMPTIONS } from '../lib/market'
import { bsPrice } from '../lib/math'
import type { Kind, Leg, Side } from '../lib/types'

export type LegDraft = Omit<Leg, 'id'>
export type RiskLevel = 'capped' | 'stock-down' | 'unlimited'

export type Preset = {
  id: string
  name: string
  group: string
  risk: RiskLevel
  blurb: string
  legs: LegDraft[]
}

export const RISK_META: Record<RiskLevel, { label: string; cls: string }> = {
  capped: { label: '风险封顶', cls: 'badge badge-safe' },
  'stock-down': { label: '承担正股下行风险', cls: 'badge badge-stock' },
  unlimited: { label: '亏损无上限', cls: 'badge badge-danger' },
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
    risk: 'capped',
    blurb: '花一笔固定权利金博上涨，跌穿行权价最多亏完权利金。',
    legs: [opt('long', 'call', 100, 45)],
  },
  {
    id: 'long-put',
    name: '买入看跌',
    group: '方向',
    risk: 'capped',
    blurb: '直接看空，或者给手里持仓买下跌保险，最大亏损锁定在权利金。',
    legs: [opt('long', 'put', 100, 45)],
  },
  {
    id: 'leaps-call',
    name: 'LEAPS 长期看涨',
    group: '方向',
    risk: 'capped',
    blurb: '买 1 年期深实值看涨（Delta 约 0.87），用不到四分之一本金模拟持股，前期时间损耗极慢。',
    legs: [opt('long', 'call', 80, 365)],
  },
  {
    id: 'covered-call',
    name: '备兑看涨',
    group: '持股增强',
    risk: 'stock-down',
    blurb: '持有股票同时卖出更高行权价的看涨，用放弃一段大涨换取权利金缓冲。',
    legs: [stock('long'), opt('short', 'call', 105, 45)],
  },
  {
    id: 'protective-put',
    name: '保护性看跌',
    group: '持股增强',
    risk: 'capped',
    blurb: '继续拿着股票，再买一张看跌当车险，跌破行权价后的亏损由看跌兜底。',
    legs: [stock('long'), opt('long', 'put', 95, 45)],
  },
  {
    id: 'collar',
    name: '领圈',
    group: '持股增强',
    risk: 'capped',
    blurb: '持股 + 买看跌设地板 + 卖更高看涨抵保费，上下盈亏都被框在区间里。',
    legs: [stock('long'), opt('long', 'put', 95, 45), opt('short', 'call', 105, 45)],
  },
  {
    id: 'short-put',
    name: '卖出看跌',
    group: '持股增强',
    risk: 'stock-down',
    blurb: '承诺在更低的行权价接股票。没跌到白收权利金，跌到了按打折成本接货。',
    legs: [opt('short', 'put', 95, 45)],
  },
  {
    id: 'naked-call',
    name: '裸卖看涨',
    group: '高风险卖方',
    risk: 'unlimited',
    blurb: '手里没股票却空手卖看涨，最多赚权利金，遇到暴涨亏损无上限。',
    legs: [opt('short', 'call', 105, 45)],
  },
  {
    id: 'bull-call',
    name: '牛市看涨价差',
    group: '价差',
    risk: 'capped',
    blurb: '买低行权价看涨、卖高行权价看涨。比单买便宜，涨过上沿盈利封顶。',
    legs: [opt('long', 'call', 95, 45), opt('short', 'call', 105, 45)],
  },
  {
    id: 'bear-call',
    name: '熊市看涨价差',
    group: '价差',
    risk: 'capped',
    blurb: '卖低看涨收钱，再买高看涨当防爆盾，温和看跌且最大亏损写死。',
    legs: [opt('short', 'call', 95, 45), opt('long', 'call', 105, 45)],
  },
  {
    id: 'bull-put',
    name: '牛市看跌价差',
    group: '价差',
    risk: 'capped',
    blurb: '卖高看跌收权利金、买低看跌锁底线，只要不跌破行权价就能把钱留下。',
    legs: [opt('short', 'put', 105, 45), opt('long', 'put', 95, 45)],
  },
  {
    id: 'bear-put',
    name: '熊市看跌价差',
    group: '价差',
    risk: 'capped',
    blurb: '买高看跌、卖低看跌。比单买看跌便宜，跌穿下沿后不再多赚。',
    legs: [opt('long', 'put', 105, 45), opt('short', 'put', 95, 45)],
  },
  {
    id: 'long-straddle',
    name: '买入跨式',
    group: '波动',
    risk: 'capped',
    blurb: '同一行权价同时买看涨和看跌。不猜方向，赌大涨或大跌覆盖两份权利金成本。',
    legs: [opt('long', 'call', 100, 45), opt('long', 'put', 100, 45)],
  },
  {
    id: 'short-straddle',
    name: '卖出跨式',
    group: '高风险卖方',
    risk: 'unlimited',
    blurb: '平值同时卖看涨和看跌。股价横盘赚时间价值，一旦大动两侧风险极高。',
    legs: [opt('short', 'call', 100, 45), opt('short', 'put', 100, 45)],
  },
  {
    id: 'long-strangle',
    name: '买入宽跨式',
    group: '波动',
    risk: 'capped',
    blurb: '买虚值看涨加虚值看跌。比跨式便宜，但也需要股价走得更远才能回本。',
    legs: [opt('long', 'call', 105, 45), opt('long', 'put', 95, 45)],
  },
  {
    id: 'short-strangle',
    name: '卖出宽跨式',
    group: '高风险卖方',
    risk: 'unlimited',
    blurb: '卖出两侧虚值期权，横盘盈利区间更宽，但突破后亏损无上限。',
    legs: [opt('short', 'call', 105, 45), opt('short', 'put', 95, 45)],
  },
  {
    id: 'butterfly',
    name: '蝶式价差',
    group: '波动',
    risk: 'capped',
    blurb: '买两翼、卖两倍中间行权价。低成本押注到期精准停在中间，两侧风险封顶。',
    legs: [opt('long', 'call', 90, 45), opt('short', 'call', 100, 45, 2), opt('long', 'call', 110, 45)],
  },
  {
    id: 'iron-condor',
    name: '铁鹰',
    group: '波动',
    risk: 'capped',
    blurb: '卖宽跨式并在两侧加买远腿保险，押注区间震荡且最大亏损彻底封死。',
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
    risk: 'capped',
    blurb: '同一行权价卖近月、买远月，利用近月时间价值掉得更快赚钱。',
    legs: [opt('short', 'call', 100, 30), opt('long', 'call', 100, 90)],
  },
  {
    id: 'diagonal',
    name: '对角价差',
    group: '时间',
    risk: 'capped',
    blurb: '买远月低行权价看涨、卖近月高行权价看涨，既吃时间损耗也带一点看涨方向。',
    legs: [opt('long', 'call', 100, 90), opt('short', 'call', 105, 30)],
  },
  {
    id: 'pmcc',
    name: '穷人备兑 (PMCC)',
    group: '时间',
    risk: 'capped',
    blurb: '用 1 年期深实值 LEAPS 看涨替代正股，再卖近月虚值看涨收租，小本金也能做备兑。',
    legs: [opt('long', 'call', 80, 365), opt('short', 'call', 105, 30)],
  },
  {
    id: 'ratio-call',
    name: '看涨比率价差',
    group: '进阶',
    risk: 'unlimited',
    blurb: '买 1 份低行权价、卖 2 份高行权价看涨。温和上涨能赚，暴涨后多卖的那份亏损无上限。',
    legs: [opt('long', 'call', 100, 45), opt('short', 'call', 105, 45, 2)],
  },
  {
    id: 'synthetic-long',
    name: '合成股票多头',
    group: '进阶',
    risk: 'stock-down',
    blurb: '买看涨 + 卖同行权价看跌，到期盈亏斜率几乎等同于直接持股。',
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
