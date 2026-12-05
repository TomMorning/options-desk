import { useState } from 'react'
import { recommend, type Stance } from '../data/decide'
import { RISK_META, presetById } from '../data/presets'
import { MiniSpark } from './MiniSpark'

const QUESTIONS: { key: keyof Stance; label: string; options: { id: Stance[keyof Stance]; label: string }[] }[] = [
  {
    key: 'view',
    label: '1. 你对这只股票的方向看法？',
    options: [
      { id: 'up', label: '看涨' },
      { id: 'down', label: '看跌' },
      { id: 'flat', label: '横盘 / 没方向' },
    ],
  },
  {
    key: 'move',
    label: '2. 你觉得波动幅度会多大？',
    options: [
      { id: 'mild', label: '温和慢走 / 区间震荡' },
      { id: 'violent', label: '会大幅拉升或暴跌' },
    ],
  },
  {
    key: 'vol',
    label: '3. 觉得现在期权权利金贵不贵？',
    options: [
      { id: 'sell', label: '偏贵，倾向卖期权收钱' },
      { id: 'buy', label: '便宜，倾向买期权布局' },
      { id: 'skip', label: '拿不准 / 不判断' },
    ],
  },
  {
    key: 'risk',
    label: '4. 你的亏损底线是什么？',
    options: [
      { id: 'capped', label: '最大亏损必须事先封死' },
      { id: 'open', label: '可接受承担正股下行风险或高尾部风险' },
    ],
  },
  {
    key: 'holds',
    label: '5. 你手里现在持有这只股票吗？',
    options: [
      { id: 'cash', label: '空仓（只有现金）' },
      { id: 'shares', label: '已经持有 100 股以上' },
    ],
  },
]

export function Decide() {
  const [stance, setStance] = useState<Stance>({
    view: 'flat',
    move: 'mild',
    vol: 'sell',
    risk: 'capped',
    holds: 'cash',
  })
  const plan = recommend(stance)

  return (
    <div className="decide">
      <header className="page-intro">
        <p className="eyebrow">按观点选策略</p>
        <h1>先说清楚你的观点，再匹配盈亏形状</h1>
        <p className="lede">
          不用死背几十个策略名字。选好下面五个条件，右侧会直接给出最贴合的结构，如果两个想法互相打架，也会提前提醒你。
        </p>
      </header>
      <div className="decide-grid">
        <div className="qstack">
          {QUESTIONS.map((question) => (
            <fieldset key={question.key}>
              <legend>{question.label}</legend>
              <div className="pills">
                {question.options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={stance[question.key] === option.id}
                    onClick={() => setStance((prev) => ({ ...prev, [question.key]: option.id }))}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="result-stack">
          <p className="note">{plan.note}</p>
          {plan.caution && <p className="callout">{plan.caution}</p>}
          {plan.ids.map((id) => {
            const preset = presetById(id)
            if (!preset) return null
            const risk = RISK_META[preset.risk]
            return (
              <a className="rec" href={`#/lab/${id}`} key={id}>
                <MiniSpark presetId={id} />
                <span>
                  <div className="rec-head">
                    <strong>{preset.name}</strong>
                    <span className={risk.cls}>{risk.label}</span>
                  </div>
                  <small>{preset.blurb}</small>
                </span>
              </a>
            )
          })}
        </div>
      </div>
    </div>
  )
}
