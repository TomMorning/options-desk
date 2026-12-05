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
        note: '手里有股票，又怕向下的大波动：先买看跌做地板。觉得保险贵，再用更高行权价的看涨抵掉一部分费用，做成领圈。',
        caution: '这不是靠卖波动率赚钱。大跌的日子里，保险往往更贵。',
      }
    }
    if (shares && s.view === 'flat') {
      return {
        ids: ['collar', 'long-straddle'],
        note: '股票还在，又觉得会大动但不知方向：领圈把上下都封住。若你想从大波动本身赚钱，那是另一笔钱，去买跨式。',
      }
    }
    if (s.view === 'down') {
      return {
        ids: ['bear-put', 'bear-call'],
        note: '看大跌，又想卖波动，这两件事常常对着干。熊市价差把方向留下，并把亏损封在两条行权价之间。',
        caution: '不用裸卖看涨来表达下跌。涨起来它没有底。',
      }
    }
    if (s.view === 'up') {
      return {
        ids: ['bull-call', 'long-call'],
        note: '看大涨，又想卖波动，同样容易拧着。牛市看涨价差仍看涨，波动率敞口比单腿小，上方也封顶。',
        caution: '比率价差在大涨时会受伤，不把它当这个观点的答案。',
      }
    }
    return {
      ids: ['long-straddle', 'long-strangle'],
      note: '没有方向，又觉得会大动：这是买波动率的局面。卖出跨式要等的是“不会大动”，和你刚选的幅度相反。',
      caution: '若你其实认为不会大动，回到“温吞”，卖出波动率那一档才说得通。',
    }
  }

  if (s.view === 'flat' && s.move === 'violent') {
    return {
      ids: ['long-straddle', 'long-strangle'],
      note: '没有方向，但认为会走远：跨式在行权价两边都能赚，宽跨式更便宜，要走得更远才回本。波动率先上升的话，到期前的盯市也会帮你。',
    }
  }

  if (s.view === 'flat' && s.move === 'mild') {
    if (s.vol === 'buy') {
      return {
        ids: ['calendar', 'diagonal'],
        note: '价格大致不动，又觉得波动率便宜：卖近月、买远月，通常是净多波动率，同时在收近月更快的时间价值。',
      }
    }
    if (shares && capped) {
      return {
        ids: ['collar', 'iron-condor'],
        note: '手里有股票、预期温吞、还要有底：领圈给股票一个地板，并用看涨抵掉一部分保险费。铁鹰不占用这只股票，是另一种有底的卖波动。',
      }
    }
    if (!capped) {
      return {
        ids: ['short-strangle', 'short-straddle'],
        note: '温吞，并且接受尾部没有底：卖出宽跨式或跨式，赚的是时间价值。价格一旦走远，亏损没有上限。',
        caution: '裸卖的最大亏损不是一个可以事先写死的数。跳空不会停在你画的那条线上。',
      }
    }
    if (s.vol === 'skip') {
      return {
        ids: ['iron-condor', 'calendar'],
        note: '不判断波动率，只觉得不会大动：铁鹰吃时间价值并把两边封住；跨期更依赖近月掉得比远月快。两条不是同一种赌注。',
      }
    }
    return {
      ids: ['iron-condor', 'butterfly'],
      note: '温吞，而且权利金不薄：铁鹰和蝶式都是卖波动，亏损被远腿封住。蝶式更便宜，也更需要价格停在中间。',
    }
  }

  if (s.view === 'up' && s.move === 'violent') {
    if (shares) {
      return {
        ids: ['long-call', 'bull-call'],
        note: '既持有股票又看大涨：不要用备兑把上涨卖掉。方向用看涨或牛市价差表达更干净；若只是怕跌，另买看跌，那是保险，不是这个方向赌注本身。',
      }
    }
    if (capped) {
      return {
        ids: ['bull-call', 'long-call'],
        note: '看大涨、亏损要有底：买入看涨最多亏权利金。牛市价差更便宜，涨过上方行权价就不再多赚。',
      }
    }
    return {
      ids: ['long-call', 'synthetic-long'],
      note: '看大涨、可以承担股票式的下方风险：买入看涨亏损仍有限。合成股票多头（买看涨、卖看跌）更像持股，下方没有期权那种地板。',
      caution: '合成股票被行权时，你要准备好按行权价买入股票。',
    }
  }

  if (s.view === 'up' && s.move === 'mild') {
    if (s.vol === 'buy') {
      return {
        ids: ['bull-call', 'diagonal'],
        note: '温和看涨，同时觉得权利金便宜：牛市看涨价差把成本压低。对角价差再在近月卖出更高行权价，用时间价值补贴远月。',
      }
    }
    if (shares) {
      return capped
        ? {
            ids: ['collar', 'bull-put'],
            note: '有股票、温和看涨、希望有底：领圈是带保险的备兑。牛市看跌价差不增加股票，亏损也被宽度封住。',
          }
        : {
            ids: ['covered-call', 'short-put'],
            note: '有股票、温和看涨、接受下方仍像持股：备兑用上方涨幅换权利金。卖出虚值看跌是另一条收权利金的路，被指派就要再买进股票。',
            caution: '备兑的下跌和持股是同一量级，权利金只把盈亏平衡下移一点。',
          }
    }
    return capped
      ? {
          ids: ['bull-put', 'bull-call'],
          note: '温和看涨、亏损要有底：收权利金用牛市看跌价差，付权利金用牛市看涨价差。宽度减去净权利金，就是另一头的边界。',
        }
      : {
          ids: ['short-put', 'covered-call'],
          note: '温和看涨、愿意承担下行：卖出看跌等于承诺在更低的价格买股票。备兑则是买入股票，再把上方卖掉。',
          caution: '两条在下跌时都没有期权式的地板。',
        }
  }

  if (s.view === 'down' && s.move === 'violent') {
    if (shares) {
      return {
        ids: ['protective-put', 'collar'],
        note: '手里有股票又怕大跌：买入看跌是保险。若觉得保险贵，再卖出更高行权价的看涨，做成领圈，上方也一起封住。',
      }
    }
    return {
      ids: capped ? ['long-put', 'bear-put'] : ['long-put', 'bear-put'],
      note: '看大跌：买入看跌最多亏权利金。熊市看跌价差更便宜，跌破下方行权价就不再多赚。',
    }
  }

  if (shares) {
    return {
      ids: ['protective-put', 'collar'],
      note: '有股票、预期温和下跌：买入看跌是地板。领圈用卖出看涨来降低保险费，上方也因此封住。',
    }
  }
  if (s.vol === 'buy') {
    return {
      ids: ['bear-put', 'long-put'],
      note: '温和下跌、权利金便宜：熊市看跌价差成本更低。单买看跌更纯，盈亏平衡也更远。',
    }
  }
  return capped
    ? {
        ids: ['bear-call', 'bear-put'],
        note: '温和下跌、希望有底：熊市看涨价差收权利金，适合觉得波动率不便宜的时候。熊市看跌价差付权利金，方向更直接。',
      }
    : {
        ids: ['bear-call', 'bear-put'],
        note: '温和下跌，这里仍给你有底的价差。裸卖看涨看起来收得更多，涨起来没有底。',
        caution: '就算你接受尾部风险，这个决策台也不把裸卖看涨当成温和下跌的答案。',
      }
}
