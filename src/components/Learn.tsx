import { useMemo, useState } from 'react'
import { LESSONS, PARTS, lessonById } from '../data/lessons'
import { materialize, presetById } from '../data/presets'
import { signed } from '../lib/format'
import { DEFAULT_MARKET } from '../lib/market'
import { expiryLabel, nearestExpiry, pnlAt } from '../lib/position'
import { useProgress } from '../state/progress'
import { PayoffChart } from './PayoffChart'

export function Learn({ lessonId }: { lessonId?: string }) {
  const lesson = lessonId ? lessonById(lessonId) : undefined
  if (!lesson) return <Catalog unknown={Boolean(lessonId)} />
  return <Article key={lesson.id} lessonId={lesson.id} />
}

function Catalog({ unknown }: { unknown: boolean }) {
  const { done } = useProgress()
  return (
    <div className="catalog">
      <header className="page-intro">
        <p className="eyebrow">学习路径</p>
        <h1>十七节，按书的脉络走。</h1>
        <p className="lede">
          已完成 {done.length} / {LESSONS.length}。主题顺序参考《期权投资策略》，讲解和例题是原创的。
        </p>
        {unknown && <p className="info-banner">没有这一节，从下面的目录接着看。</p>}
      </header>
      {PARTS.map((part) => (
        <section className="part" key={part.id}>
          <div>
            <p className="eyebrow">{part.book}</p>
            <h2>{part.title}</h2>
            <p>{part.thesis}</p>
          </div>
          <div className="lesson-list">
            {LESSONS.filter((lesson) => lesson.part === part.id).map((lesson) => {
              const index = LESSONS.findIndex((item) => item.id === lesson.id) + 1
              return (
                <a className="lesson-row" href={`#/learn/${lesson.id}`} key={lesson.id}>
                  <span className="idx">{String(index).padStart(2, '0')}</span>
                  <span>
                    <strong>{lesson.title}</strong>
                    <small>{lesson.minutes} 分钟{done.includes(lesson.id) ? ' · 已完成' : ''}</small>
                  </span>
                </a>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function Article({ lessonId }: { lessonId: string }) {
  const lesson = lessonById(lessonId)!
  const { done, mark } = useProgress()
  const [picked, setPicked] = useState<number | null>(null)
  const index = LESSONS.findIndex((item) => item.id === lesson.id)
  const prev = LESSONS[index - 1]
  const next = LESSONS[index + 1]
  const revealed = picked !== null

  return (
    <div className="learn-grid">
      <aside className="side">
        {PARTS.map((part) => (
          <div key={part.id}>
            <p className="eyebrow">{part.title}</p>
            {LESSONS.filter((item) => item.part === part.id).map((item) => (
              <a key={item.id} href={`#/learn/${item.id}`} className={item.id === lesson.id ? 'is-on' : ''} aria-current={item.id === lesson.id ? 'page' : undefined}>
                {done.includes(item.id) ? '● ' : ''}
                {item.title}
              </a>
            ))}
          </div>
        ))}
      </aside>
      <div className="lesson-main">
        <header className="page-intro">
          <p className="eyebrow">
            {PARTS.find((part) => part.id === lesson.part)?.book} · {String(index + 1).padStart(2, '0')} / {LESSONS.length}
          </p>
          <h1>{lesson.title}</h1>
        </header>
        <LessonLab presetId={lesson.preset} />
        <article className="article">
          {lesson.sections.map((section) => (
            <section key={section.h}>
              <h2>{section.h}</h2>
              {section.p.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          ))}
          {lesson.table && (
            <table className="sheet">
              <caption>{lesson.table.caption}</caption>
              <thead>
                <tr>
                  {lesson.table.columns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lesson.table.rows.map((row) => (
                  <tr key={row.join('|')}>
                    {row.map((cell) => (
                      <td key={cell}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="callout">{lesson.pitfall}</p>
          {lesson.also && lesson.also.length > 0 && (
            <div className="also">
              {lesson.also.map((id) => (
                <a key={id} className="chip" href={`#/lab/${id}`}>
                  实验：{presetById(id)?.name}
                </a>
              ))}
            </div>
          )}
          {lesson.extraLink && (
            <p>
              <a className="btn btn-ghost" href={lesson.extraLink.href}>
                {lesson.extraLink.label}
              </a>
            </p>
          )}
        </article>
        <section className="check">
          <p className="eyebrow">这一节的一道题</p>
          <h2>{lesson.check.q}</h2>
          <div className="choices">
            {lesson.check.choices.map((choice, choiceIndex) => {
              const cls = revealed
                ? choiceIndex === lesson.check.answer
                  ? 'is-right'
                  : choiceIndex === picked
                    ? 'is-wrong'
                    : ''
                : ''
              return (
                <button key={choice} type="button" className={cls} disabled={revealed} onClick={() => setPicked(choiceIndex)}>
                  {choice}
                </button>
              )
            })}
          </div>
          {revealed && <p className="why">{lesson.check.why}</p>}
          <div className="row-actions">
            {done.includes(lesson.id) ? (
              <span className="fine">这节已记入进度。</span>
            ) : (
              <button type="button" className="btn btn-primary" disabled={!revealed} onClick={() => mark(lesson.id)}>
                学完这一节
              </button>
            )}
          </div>
        </section>
        <nav className="pager">
          {prev ? <a href={`#/learn/${prev.id}`}>上一节 · {prev.title}</a> : <span />}
          {next ? <a href={`#/learn/${next.id}`}>下一节 · {next.title}</a> : <a href="#/quiz">去做测验</a>}
        </nav>
      </div>
    </div>
  )
}

function LessonLab({ presetId }: { presetId: string }) {
  const legs = useMemo(() => materialize(presetById(presetId)!), [presetId])
  const [spot, setSpot] = useState(100)
  const market = { ...DEFAULT_MARKET, spot }
  const exp = pnlAt(legs, market, spot, nearestExpiry(legs))
  return (
    <section className="ticket lesson-ticket">
      <div className="ticket-top">
        <div>
          <p className="eyebrow">拖一拖 · {presetById(presetId)?.name}</p>
          <p>{presetById(presetId)?.blurb}</p>
        </div>
        <strong className={exp >= 0 ? 'good' : 'bad'}>{signed(exp)}</strong>
      </div>
      <PayoffChart legs={legs} market={market} onSpot={setSpot} />
      <label className="slider">
        <span>
          标的 {spot.toFixed(1)} · {expiryLabel(legs)}
        </span>
        <input type="range" min={40} max={160} step={0.5} value={spot} onChange={(event) => setSpot(Number(event.target.value))} />
      </label>
      <a className="text-link" href={`#/lab/${presetId}`}>
        进实验台改这条策略
      </a>
    </section>
  )
}
