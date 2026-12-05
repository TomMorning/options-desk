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
    id: 'leaps-365',
    label: 'LEAPS 深实值（365 天）',
    note: '1 年期 $80 深实值看涨：Delta 高达 0.87 几乎同步正股，每天时间损耗极小，但对波动率（Vega）依然敏感。',
    kind: 'call',
    side: 'long',
    spot: 100,
    strike: 80,
    dte: 365,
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

  const isLong = side === 'long'
  const isCall = input.kind === 'call'

  const cases: {
    id: string
    title: string
    next: { spot: number; iv: number; dte: number }
    explain: (pnl: number) => string
  }[] = [
    {
      id: 'spot-up-5',
      title: '股价大涨 $5',
      next: { spot: input.spot + 5, iv: input.iv, dte: input.dte },
      explain: (pnl) => {
        if (Math.abs(pnl) < 1e-4) return '合约处于深度虚值，这 $5 上涨暂时还没带动价格。'
        if (isLong) {
          return isCall
            ? '方向有利，Delta 带着赚，正 Gamma 还会让越涨赚得越快。'
            : '方向走反，但作为买方有正 Gamma 缓冲，最大亏损也封顶在权利金。'
        }
        return isCall
          ? '方向不利，负 Gamma 会让越涨亏得越快，卖方看涨上方风险无上限。'
          : '方向有利，权利金向 0 收敛，但卖方有负 Gamma，收益越往上越平缓并封顶在权利金。'
      },
    },
    {
      id: 'spot-down-5',
      title: '股价大跌 $5',
      next: { spot: Math.max(1, input.spot - 5), iv: input.iv, dte: input.dte },
      explain: (pnl) => {
        if (Math.abs(pnl) < 1e-4) return '合约处于深度虚值，这 $5 下跌暂时还没带动价格。'
        if (isLong) {
          return isCall
            ? '方向走反，正 Gamma 让越跌亏得越慢，最坏也只亏完权利金。'
            : '方向有利，买看跌吃满下跌，正 Gamma 会让越跌赚得越快。'
        }
        return isCall
          ? '方向有利，看涨权利金缩水落袋，但收益上限封死在当初收的权利金。'
          : '方向不利，负 Gamma 会让越跌亏得越快，跌破行权价后要准备接股。'
      },
    },
    {
      id: 'pass-7d',
      title: '横盘不动过 7 天',
      next: { spot: input.spot, iv: input.iv, dte: Math.max(0, input.dte - 7) },
      explain: (pnl) => {
        if (Math.abs(pnl) < 1e-4) return '剩余时间价值几乎归零，再过 7 天已没有明显变化。'
        if (isLong) {
          return pnl < 0
            ? '股价一分没跌，但时间白白流走，买方每天都在付 Theta“房租”。'
            : '深实值欧式看跌因折现利率小幅抬升现值，时间损耗被利率因素抵消。'
        }
        return pnl >= 0
          ? '横盘是卖方的朋友，时间流逝直接把权利金转成你的利润。'
          : '深实值欧式看跌受利率折现影响略微升值，卖方出现小幅浮亏。'
      },
    },
    {
      id: 'iv-drop-15',
      title: '波动率骤降 15 个百分点',
      next: { spot: input.spot, iv: Math.max(0.05, input.iv - 0.15), dte: input.dte },
      explain: (pnl) => {
        if (Math.abs(pnl) < 1e-4) return '当前波动率已处于下限 5%（或合约深度实/虚值），这次回落没有改变价格。'
        return isLong
          ? '市场预期变平静（比如财报刚发完），权利金整体打折，买方吃 Vega 亏。'
          : '波动率回落让权利金变便宜，卖方直接把之前高估的泡沫收进兜里。'
      },
    },
    {
      id: 'up-iv-crush',
      title: '股价涨 $2，但波动率跌 15 个百分点',
      next: { spot: input.spot + 2, iv: Math.max(0.05, input.iv - 0.15), dte: input.dte },
      explain: (pnl) => {
        if (isLong && isCall) {
          return pnl < 0
            ? '经典踩坑：方向看对了，但波动率塌缩（Vega）吐掉了方向赚的钱还倒贴。'
            : '因为时间价值很薄或实值够深，方向收益盖过了波动率回落。'
        }
        if (isLong && !isCall) {
          return '方向走反加上波动率塌缩，Delta 和 Vega 双重打击买方。'
        }
        if (!isLong && !isCall) {
          return '上涨方向有利且波动率回落，Delta 和 Vega 双重帮卖看跌赚钱。'
        }
        return pnl >= 0
          ? '虽然股价小涨对卖看涨不利，但波动率大跌把价格压了回来，最终仍赚。'
          : '股价上涨带来的亏损超过了波动率回落省下的钱，卖看涨出现净亏。'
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
