import { useState } from 'react'
import { recommend, type Stance } from '../data/decide'
import { presetById } from '../data/presets'
import { MiniSpark } from './MiniSpark'

const QUESTIONS: { key: keyof Stance; label: string; options: { id: Stance[keyof Stance]; label: string }[] }[] = [
  {
    key: 'view',
    label: '方向',
    options: [
      { id: 'up', label: '看涨' },
      { id: 'down', label: '看跌' },
      { id: 'flat', label: '没有方向' },
    ],
  },
  {
    key: 'move',
    label: '幅度',
    options: [
      { id: 'mild', label: '温吞' },
      { id: 'violent', label: '会走很远' },
    ],
  },
  {
    key: 'vol',
    label: '权利金',
    options: [
      { id: 'sell', label: '偏贵，想卖' },
      { id: 'buy', label: '便宜，想买' },
      { id: 'skip', label: '不判断' },
    ],
  },
  {
    key: 'risk',
    label: '亏损',
    options: [
      { id: 'capped', label: '必须有底' },
      { id: 'open', label: '尾部可以没有底' },
    ],
  },
  {
    key: 'holds',
    label: '手里',
    options: [
      { id: 'cash', label: '没有这只股票' },
      { id: 'shares', label: '已经持有股票' },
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
        <p className="eyebrow">决策台</p>
        <h1>先说观点，再给形状。</h1>
        <p className="lede">五个选择会立刻改写建议。它不替你下单，只把书里常见的结构对上你刚说的那句话，并指出哪两句话是拧着的。</p>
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
            return (
              <a className="rec" href={`#/lab/${id}`} key={id}>
                <MiniSpark presetId={id} />
                <span>
                  <strong>{preset.name}</strong>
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
