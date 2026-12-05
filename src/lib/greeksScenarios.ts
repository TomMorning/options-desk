import { bsGreeks, type OptionKind } from './math'

export type GreeksPreset = {
  id: string
  label: string
  note: string
  kind: OptionKind
  side: 'long' | 'short'
  spot: number
  strike: number
  dte: number
  iv: number
}

export const GREEKS_PRESETS: GreeksPreset[] = [
  {
    id: 'atm-45',
    label: '平值 45 天（标准）',
    note: '新手最常买的类型，涨跌和波动率对价格的影响最均衡。',
    kind: 'call',
    side: 'long',
    spot: 100,
    strike: 100,
    dte: 45,
    iv: 0.25,
  },
  {
    id: 'earnings-call',
    label: '财报前看涨（高波动）',
    note: '财报前隐含波动率飙到 55%，权利金很贵，最容易踩“股价涨了却亏钱”的坑。',
    kind: 'call',
    side: 'long',
    spot: 100,
    strike: 105,
    dte: 30,
    iv: 0.55,
  },
  {
    id: 'otm-3',
    label: '虚值 3 天（末日轮）',
    note: '单价便宜像彩票，但每天时间损耗极猛，股价稍微不动就会迅速归零。',
    kind: 'call',
    side: 'long',
    spot: 100,
    strike: 105,
    dte: 3,
    iv: 0.25,
  },
  {
    id: 'ditm-180',
    label: '深实值 180 天（像股票）',
    note: 'Delta 接近 1，几乎和拿股票同步涨跌，每天的时间损耗反而很小。',
    kind: 'call',
    side: 'long',
    spot: 100,
    strike: 80,
    dte: 180,
    iv: 0.25,
  },
]

export type GreeksBenchInput = {
  spot: number
  strike: number
  dte: number
  iv: number
  r: number
  q: number
  kind: OptionKind
}

export type ScenarioResult = {
  id: string
  title: string
  newPrice: number
  pnl: number
  pctChange: number | null
  explain: string
}

export function computeGreeksScenarios(
  input: GreeksBenchInput,
  side: 'long' | 'short',
  scale: number,
): ScenarioResult[] {
  const base = bsGreeks({
    S: input.spot,
    K: input.strike,
    T: Math.max(input.dte, 0) / 365,
    sigma: input.iv,
    r: input.r,
    q: input.q,
    kind: input.kind,
  })
  const sign = side === 'long' ? 1 : -1

  const cases: {
    id: string
    title: string
    next: { spot: number; iv: number; dte: number }
    explain: (pnl: number) => string
  }[] = [
    {
      id: 'spot-up-5',
      title: '股价大涨 5 元',
      next: { spot: input.spot + 5, iv: input.iv, dte: input.dte },
      explain: (pnl) =>
        pnl >= 0
          ? '方向有利，Delta 带着赚，Gamma 还会让越涨赚得越快。'
          : '方向不利，Delta 带来亏损；卖方还要小心 Gamma 放大亏损速度。',
    },
    {
      id: 'spot-down-5',
      title: '股价大跌 5 元',
      next: { spot: Math.max(1, input.spot - 5), iv: input.iv, dte: input.dte },
      explain: (pnl) =>
        pnl >= 0
          ? '下跌对你的方向有利，合约价值朝着有利一侧加速。'
          : '方向走反；如果是买方，最大亏损仍然封顶在当初付出的权利金。',
    },
    {
      id: 'pass-7d',
      title: '横盘不动过 7 天',
      next: { spot: input.spot, iv: input.iv, dte: Math.max(0, input.dte - 7) },
      explain: (pnl) =>
        pnl < 0
          ? '股价一分没跌，但时间白白流走，Theta 每天都在扣“房租”。'
          : '横盘对卖方是朋友，时间流逝直接把权利金转成你的利润。',
    },
    {
      id: 'iv-drop-15',
      title: '波动率骤降 15 个百分点',
      next: { spot: input.spot, iv: Math.max(0.05, input.iv - 0.15), dte: input.dte },
      explain: (pnl) =>
        pnl < 0
          ? '市场预期变平静（比如财报刚发完），权利金整体打折，买方吃 Vega 亏。'
          : '波动率回落让权利金变便宜，卖方直接把高估的泡沫收进兜里。',
    },
    {
      id: 'up-iv-crush',
      title: '股价涨 2 元，但波动率跌 15 个百分点',
      next: { spot: input.spot + 2, iv: Math.max(0.05, input.iv - 0.15), dte: input.dte },
      explain: (pnl) => {
        if (side === 'long' && input.kind === 'call' && pnl < 0) {
          return '经典踩坑：方向看对了，但波动率塌缩（Vega）吐掉了方向赚的钱还倒贴。'
        }
        if (side === 'long' && input.kind === 'call' && pnl >= 0) {
          return '因为时间价值很薄或实值够深，方向收益盖过了波动率回落。'
        }
        return pnl >= 0
          ? '波动率回落帮了大忙，抵消了部分或全部不利的价格波动。'
          : '价格方向与波动率变化叠加，最终净亏损。'
      },
    },
  ]

  return cases.map((item) => {
    const next = bsGreeks({
      S: item.next.spot,
      K: input.strike,
      T: Math.max(item.next.dte, 0) / 365,
      sigma: item.next.iv,
      r: input.r,
      q: input.q,
      kind: input.kind,
    })
    const pnl = sign * (next.price - base.price) * scale
    const pctChange = base.price > 0.005 ? (sign * (next.price - base.price)) / base.price : null
    return {
      id: item.id,
      title: item.title,
      newPrice: next.price * scale,
      pnl,
      pctChange,
      explain: item.explain(pnl),
    }
  })
}
