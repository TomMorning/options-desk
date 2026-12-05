export type GlossaryEntry = {
  id: string
  term: string
  en: string
  group: '基础' | '价格与波动' | '交易与风控' | '希腊字母'
  plain: string
  example: string
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'call',
    term: '看涨期权',
    en: 'Call',
    group: '基础',
    plain: '花一笔定金买到的“按约定价买股票的权利”。股价涨过约定价越多，这张权利越值钱；跌了最多放弃定金。',
    example: '花 $3 买 $100 看涨，到期股价涨到 $110，行权能赚 $10 差价，扣掉 $3 成本净赚 $7。',
  },
  {
    id: 'put',
    term: '看跌期权',
    en: 'Put',
    group: '基础',
    plain: '花一笔保费买到的“按约定价卖股票的权利”。股价跌得越惨，这张保险赔得越多；不跌最多损失保费。',
    example: '手里有 $100 股票，花 $2.50 买 $95 看跌，就算股价跌到 $70，你依然有权按 $95 卖掉。',
  },
  {
    id: 'strike',
    term: '行权价',
    en: 'Strike Price / K',
    group: '基础',
    plain: '合约里提前写死的买卖成交价。在盈亏图上，行权价就是那条折线发生弯折的拐点。',
    example: '$105 看涨期权，意思是在到期前你有权按 $105 买入，而不是预测股价一定停在 $105。',
  },
  {
    id: 'premium',
    term: '权利金',
    en: 'Premium',
    group: '基础',
    plain: '买这张期权要付的价格（卖方收到的钱）。美股标准期权 1 张对应 100 股，报价 $3 意味着买 1 张要花 $300。',
    example: '买方最坏的结果就是把这笔权利金全部亏完；卖方最好的结果就是把这笔钱全部留住。',
  },
  {
    id: 'dte',
    term: '到期天数',
    en: 'DTE (Days to Expiration)',
    group: '基础',
    plain: '合约距离作废还剩几天。过了到期日，没行权也没卖掉的合约会自动失效。',
    example: '同样行权价，剩 90 天的合约一定比剩 7 天的贵，因为多出 83 天等待行情的机会。',
  },
  {
    id: 'moneyness',
    term: '实值 / 平值 / 虚值',
    en: 'ITM / ATM / OTM',
    group: '价格与波动',
    plain: '描述“现在立刻行权划不划算”。实值＝立刻行权就有差价；平值＝行权价刚好贴着现价；虚值＝现在行权不划算，全靠未来波动。',
    example: '股价 $100 时，$95 看涨是实值（自带 $5 差价），$100 看涨是平值，$110 看涨是虚值。',
  },
  {
    id: 'intrinsic',
    term: '内在价值',
    en: 'Intrinsic Value',
    group: '价格与波动',
    plain: '假设此刻立刻行权，能马上拿到的真金白银差价。虚值期权的内在价值是 $0。',
    example: '股价 $106，$100 看涨报价 $8：其中 $6 是实打实的内在价值，剩下 $2 是时间价值。',
  },
  {
    id: 'time-value',
    term: '时间价值',
    en: 'Time Value / Extrinsic Value',
    group: '价格与波动',
    plain: '期权价格高出内在价值的那部分，本质上是市场给“到期前还能波动多大”标的价。到期那天它会归零。',
    example: '距离到期越近，时间价值掉得越快，尤其是最后两周，俗称“时间损耗”。',
  },
  {
    id: 'iv',
    term: '隐含波动率',
    en: 'Implied Volatility / IV',
    group: '价格与波动',
    plain: '从当前期权市价反推出来的“市场预期波动幅度”。把它直接理解成期权现在的“贵不贵”温度计就行。',
    example: '财报前大家怕暴涨暴跌，抢着买期权，IV 会从 25% 飙到 55%，同款期权贵出一大截。',
  },
  {
    id: 'iv-crush',
    term: '波动率塌缩',
    en: 'IV Crush',
    group: '价格与波动',
    plain: '重大消息（如财报、议息）落地后，不确定性瞬间消失，隐含波动率断崖式下跌，导致看涨和看跌同时大贬值。',
    example: '财报前买看涨，财报后股价确实涨了 2%，但 IV 从 55% 跌回 25%，手里的看涨反而亏了钱。',
  },
  {
    id: 'breakeven',
    term: '盈亏平衡点',
    en: 'Breakeven / BE',
    group: '交易与风控',
    plain: '到期结算时刚好不赚不亏的股价位置。在盈亏图上就是实线穿过 0 轴的那个点。',
    example: '花 $4 买 $100 看涨，股价必须涨到 $104 以上才开始净赚，$104 就是盈亏平衡点。',
  },
  {
    id: 'close-vs-exercise',
    term: '平仓 vs 行权',
    en: 'Close vs Exercise',
    group: '交易与风控',
    plain: '平仓是直接把手里这张合约卖回市场赚差价；行权是真拿出大笔现金按约定价买进或卖出股票。多数交易者靠平仓了结。',
    example: '期权从 $3 涨到 $7，直接平仓落袋赚 $4，还顺手卖掉了剩余时间价值；提前行权会白白扔掉时间价值。',
  },
  {
    id: 'assignment',
    term: '指派',
    en: 'Assignment',
    group: '交易与风控',
    plain: '当买方决定行权时，交易所随机抽中一位卖方必须履约。被指派后，卖方不能拒绝。',
    example: '卖出 $95 看跌，到期股价跌到 $90，你会被指派，必须掏出 $9,500 按 $95 接下 100 股股票。',
  },
  {
    id: 'covered-vs-naked',
    term: '备兑 vs 裸卖',
    en: 'Covered vs Naked',
    group: '交易与风控',
    plain: '手里有对应股票兜底再卖看涨叫“备兑”；手里没股票空手卖看涨叫“裸卖”。前者最多少赚涨幅，后者涨起来亏损无上限。',
    example: '持有 100 股卖 1 张看涨是备兑；没持股直接卖看涨就是裸卖，风险完全不是一个量级。',
  },
  {
    id: 'leaps',
    term: 'LEAPS 长期期权',
    en: 'Long-Term Equity Anticipation Securities',
    group: '交易与风控',
    plain: '到期时间通常在 1 年以上（1~2 年）的长期期权。美股里常买深实值 LEAPS 看涨（Delta 0.80 以上）来用较少资金替代正股持股。',
    example: '股价 $100 时，买 1 张 1 年期 $80 看涨约花 $2,415，短线涨跌感受接近拿 87 股正股，但前期每天时间损耗很小。',
  },
  {
    id: 'pmcc',
    term: '穷人备兑（PMCC）',
    en: "Poor Man's Covered Call",
    group: '交易与风控',
    plain: '本质上是长期对角价差：不花大钱买 100 股正股，而是先买 1 张远期深实值 LEAPS 看涨当底仓，再定期卖出近月虚值看涨收权利金。',
    example: '买 365 天 $80 看涨（付 $24.15）+ 卖 30 天 $105 看涨（收 $1.15），净投入 $2,300 就能做出类似备兑收租的效果。',
  },
  {
    id: 'delta',
    term: 'Delta（Δ）',
    en: '方向敏感度',
    group: '希腊字母',
    plain: '股价每涨 $1，这张期权大概跟涨多少。买 1 张 Delta 0.50 的看涨，短线涨跌感受约等于持有 50 股正股。',
    example: '看涨 Delta 在 0 到 +1 之间，看跌在 -1 到 0 之间；越接近深实值，越接近正股的 1。',
  },
  {
    id: 'theta',
    term: 'Theta（Θ）',
    en: '每日时间损耗',
    group: '希腊字母',
    plain: '假设股价和波动率都不动，每多过 1 天，这张期权大概自己掉多少钱。买方付房租（负），卖方收房租（正）。',
    example: '1 张合约 Theta 为 -$5，意思是在其他条件不变时，放着不管每天大概少 $5。',
  },
  {
    id: 'vega',
    term: 'Vega（V）',
    en: '波动率敏感度',
    group: '希腊字母',
    plain: '隐含波动率每涨跌 1 个百分点，期权价格大概变多少。买期权怕波动率跌（Vega 为正），卖期权怕波动率飙升（Vega 为负）。',
    example: '1 张合约 Vega 是 +$14，如果财报后 IV 骤降 10 个百分点，单这一项就能让合约少值约 $140。',
  },
  {
    id: 'gamma',
    term: 'Gamma（Γ）',
    en: 'Delta 的加速度',
    group: '希腊字母',
    plain: '股价每动 $1，你的 Delta 本身会变化多少。临近到期的平值期权 Gamma 最大，盈亏会像坐过山车一样突然变陡。',
    example: '买方拥有正 Gamma（涨了越赚越快，跌了越亏越慢）；卖方背着负 Gamma，最怕临期突然跳空。',
  },
]

export function filterGlossary(query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return GLOSSARY
  return GLOSSARY.filter(
    (entry) =>
      entry.term.toLowerCase().includes(q) ||
      entry.en.toLowerCase().includes(q) ||
      entry.plain.toLowerCase().includes(q) ||
      entry.group.toLowerCase().includes(q),
  )
}
