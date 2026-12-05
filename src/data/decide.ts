export type Stance = {
  view: 'up' | 'down' | 'flat'
  move: 'mild' | 'violent'
  vol: 'sell' | 'buy' | 'skip'
  risk: 'capped' | 'open'
  holds: 'cash' | 'shares'
}

export type Plan = {
  ids: string[]
  note: string
  caution?: string
}

export function recommend(s: Stance): Plan {
  const capped = s.risk === 'capped'
  const shares = s.holds === 'shares'

  if (s.move === 'violent' && s.vol === 'sell') {
    if (shares && s.view === 'down') {
      return {
        ids: ['protective-put', 'collar'],
        note: '手里有股票又担心暴跌：先买看跌给持仓装地板。如果觉得保费太贵，可以顺手卖一张更高行权价的看涨抵掉一部分保费，做成领圈。',
        caution: '大跌时保险通常本身就贵，这时候重点是风控，不是靠卖波动率赚外快。',
      }
    }
    if (shares && s.view === 'flat') {
      return {
        ids: ['collar', 'long-straddle'],
        note: '手里拿着股票，又觉得要大震荡但看不清方向：领圈能把上下风险先框住；如果你想专门从大震荡里赚钱，那是另一笔交易，得用买入跨式。',
      }
    }
    if (s.view === 'down') {
      return {
        ids: ['bear-put', 'bear-call'],
        note: '“预期大跌”和“想卖高波动”往往互相打架。用熊市价差既能保留看跌方向、少受波动率影响，又把最大亏损封死在两根行权价之间。',
        caution: '不要用裸卖看涨来表达看跌——万一反手暴涨，亏损没有上限。',
      }
    }
    if (s.view === 'up') {
      return {
        ids: ['bull-call', 'long-call'],
        note: '“预期大涨”又想“卖高波动”同样容易冲突。牛市看涨价差能用卖出的高价腿抵消一部分高权利金，同时保留温和到中等幅度的上涨收益。',
        caution: '不要为了收钱去做看涨比率价差，真正大涨时多卖的那条腿会让你倒亏。',
      }
    }
    return {
      ids: ['long-straddle', 'long-strangle'],
      note: '没方向但预期大震荡：这本质上是买波动率的局面。卖出跨式赚的是“风平浪静”的钱，和你刚选的“会大动”正好相反。',
      caution: '如果你其实觉得股价大概率横盘，把“幅度”改回“温和震荡”，卖波动策略才合理。',
    }
  }

  if (s.view === 'flat' && s.move === 'violent') {
    return {
      ids: ['long-straddle', 'long-strangle'],
      note: '不猜涨跌、只赌大行情：买入跨式往左往右冲远了都能赚；买入宽跨式花钱更少，但股价必须走得更远才回本。',
    }
  }

  if (s.view === 'flat' && s.move === 'mild') {
    if (s.vol === 'buy') {
      return {
        ids: ['calendar', 'diagonal'],
        note: '预计横盘不动，但觉得现在期权不算贵：卖近月、买远月的跨期价差，既能收近月更快的时间损耗，又保留了未来波动率回升的弹性。',
      }
    }
    if (shares && capped) {
      return {
        ids: ['collar', 'iron-condor'],
        note: '手里有股票、预计横盘、还要求亏损必须封顶：领圈能给持仓加上安全地板并用看涨省保费；铁鹰则是独立于持股的区间收租方案。',
      }
    }
    if (!capped) {
      return {
        ids: ['short-strangle', 'short-straddle'],
        note: '判断横盘且你能承受极端行情的无限亏损：卖出宽跨式或跨式可以直接赚时间价值，但一旦遇到跳空突破，风险极大。',
        caution: '这类裸卖策略亏损没有上限，实盘中跳空不会按你的止损线乖乖停住。',
      }
    }
    if (s.vol === 'skip') {
      return {
        ids: ['iron-condor', 'calendar'],
        note: '不判断期权贵贱、只觉得会在区间内横盘：铁鹰用两翼保险封死尾部风险来赚时间；跨期则是赌近月掉得比远月快。',
      }
    }
    return {
      ids: ['iron-condor', 'butterfly'],
      note: '判断横盘、权利金偏贵、且必须控制最大亏损：铁鹰盈利区间更宽；蝶式成本更便宜，但需要到期股价停在更精准的中间位置。',
    }
  }

  if (s.view === 'up' && s.move === 'violent') {
    if (shares) {
      return {
        ids: ['long-call', 'bull-call'],
        note: '手里有股票且看大涨：千万别卖备兑把大涨卖飞了。想加大仓位弹性，额外买看涨或牛市价差更干脆。',
      }
    }
    if (capped) {
      return {
        ids: ['bull-call', 'long-call', 'leaps-call'],
        note: '看大涨且亏损必须封顶：买入看涨弹性最大；牛市看涨价差能压低成本；如果看好中长期趋势又怕短线时间损耗，可以看 1 年期深实值 LEAPS 长期看涨。',
      }
    }
    return {
      ids: ['long-call', 'synthetic-long'],
      note: '看大涨且愿意承担像持股一样的下跌风险：买入看涨仍自带亏损封顶；合成股票多头（买看涨+卖看跌）走势几乎等同直接买股。',
      caution: '合成股票多头下跌时没有止损地板，看跌被指派时需要按行权价掏钱接股。',
    }
  }

  if (s.view === 'up' && s.move === 'mild') {
    if (s.vol === 'buy') {
      return {
        ids: ['bull-call', 'pmcc', 'diagonal'],
        note: '温和看涨、权利金偏便宜：牛市看涨价差直接控住成本；如果想长期看多顺手收租，可以用 LEAPS 搭穷人备兑（PMCC）或普通对角价差。',
      }
    }
    if (shares) {
      return capped
        ? {
            ids: ['collar', 'bull-put'],
            note: '有股票、温和看涨、又不想承受暴跌：领圈相当于给备兑加了一层看跌保险；牛市看跌价差则独立小仓位赚权利金且风险封顶。',
          }
        : {
            ids: ['covered-call', 'short-put'],
            note: '有股票、温和看涨、且愿意继续承受持股波动：备兑看涨用放弃一段大涨换现金缓冲；如果想低位加仓，也可以卖现金担保看跌。',
            caution: '备兑和卖看跌在暴跌时都没有地板，权利金只能抵消一小段跌幅。',
          }
    }
    return capped
      ? {
          ids: ['bull-put', 'bull-call'],
          note: '空仓温和看涨、要求亏损封顶：觉得权利金偏贵就用牛市看跌价差收钱，想直接花钱博上涨就用牛市看涨价差。',
        }
      : {
          ids: ['short-put', 'covered-call'],
          note: '温和看涨、愿意逢低买进这只股票：卖出看跌相当于领着权利金挂单抄底；备兑则是直接买股并卖掉上方涨幅（两者到期盈亏等价）。',
          caution: '这两种策略都要求你真正愿意按行权价持有这只股票，并备好足额现金。',
        }
  }

  if (s.view === 'down' && s.move === 'violent') {
    if (shares) {
      return {
        ids: ['protective-put', 'collar'],
        note: '手里有股票又怕暴跌：买入看跌是最直接的保险。如果嫌保费贵，可以卖一张更高行权价的看涨组成领圈来分摊成本。',
      }
    }
    return {
      ids: ['long-put', 'bear-put'],
      note: '空仓看大跌：买入看跌最多亏权利金、跌越惨赚越多；熊市看跌价差成本更低，但跌破下方行权价后盈利封顶。',
    }
  }

  if (shares) {
    return {
      ids: ['protective-put', 'collar'],
      note: '手里有股票、担心走弱：买看跌给持仓加地板；想少花保费就用领圈，拿放弃上方大涨来换取保险费。',
    }
  }
  if (s.vol === 'buy') {
    return {
      ids: ['bear-put', 'long-put'],
      note: '温和看跌且权利金便宜：熊市看跌价差能进一步压低成本和盈亏平衡点；单买看跌结构更简单。',
    }
  }
  return capped
    ? {
        ids: ['bear-call', 'bear-put'],
        note: '温和看跌、要求风险封顶：期权偏贵时用熊市看涨价差收权利金，方向明确时用熊市看跌价差直接布局。',
      }
    : {
        ids: ['bear-call', 'bear-put'],
        note: '温和看跌这里依然优先推荐封顶的熊市价差。相比裸卖看涨，多买一张高价看涨保护腿的成本很低，却能避免暴涨爆仓。',
        caution: '哪怕你能接受高风险，也尽量不要用裸卖看涨来赌温和下跌。',
      }
}
