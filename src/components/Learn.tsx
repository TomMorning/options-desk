import { useMemo, useState } from 'react'
import { LESSONS, PARTS, lessonById, type Lesson } from '../data/lessons'
import { materialize, presetById } from '../data/presets'
import { parseBoldSegments, signedUsd, usd } from '../lib/format'
import { DEFAULT_MARKET } from '../lib/market'
import { expiryLabel, nearestExpiry, pnlAt } from '../lib/position'
import type { Leg, Market } from '../lib/types'
import { useProgress } from '../state/progress'
import { PayoffChart } from './PayoffChart'

export function Learn({ lessonId }: { lessonId?: string }) {
  const lesson = lessonId ? lessonById(lessonId) : undefined
  if (!lesson) return <Catalog unknown={Boolean(lessonId)} />
  return <Article key={lesson.id} lesson={lesson} />
}

function Catalog({ unknown }: { unknown: boolean }) {
  const { done } = useProgress()
  return (
    <div className="catalog">
      <header className="page-intro">
        <p className="eyebrow">系统课程</p>
        <h1>{LESSONS.length} 节入门课，从零看懂期权</h1>
        <p className="lede">
          已完成 {done.length} / {LESSONS.length} 节。每节配有生活类比、手算例子和互动实验，不堆公式，按顺序看完就能建立清晰的实战直觉。
        </p>
        {unknown && <p className="info-banner">没有找到这一节，你可以从下面的目录继续。</p>}
      </header>
      <div className="path">
        {PARTS.map((part) => (
          <section className="part" key={part.id}>
            <div className="part-meta">
              <p className="eyebrow">{part.stage}</p>
              <h2>{part.title}</h2>
              <p>{part.thesis}</p>
            </div>
            <div className="lesson-list">
              {LESSONS.filter((lesson) => lesson.part === part.id).map((lesson) => {
                const index = LESSONS.findIndex((item) => item.id === lesson.id) + 1
                const finished = done.includes(lesson.id)
                return (
                  <a className="lesson-row" href={`#/learn/${lesson.id}`} key={lesson.id}>
                    <span className={finished ? 'lesson-num is-done' : 'lesson-num'}>
                      {finished ? '✓' : String(index).padStart(2, '0')}
                    </span>
                    <span>
                      <strong>{lesson.title}</strong>
                      <small>{lesson.summary}</small>
                    </span>
                    <span className="lesson-meta">{lesson.minutes} 分钟</span>
                  </a>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function Article({ lesson }: { lesson: Lesson }) {
  const { done, mark } = useProgress()
  const [picked, setPicked] = useState<number | null>(null)
  const index = LESSONS.findIndex((item) => item.id === lesson.id)
  const prev = LESSONS[index - 1]
  const next = LESSONS[index + 1]
  const revealed = picked !== null
  const isDone = done.includes(lesson.id)

  function onPick(choiceIndex: number) {
    setPicked(choiceIndex)
    if (choiceIndex === lesson.check.answer) {
      mark(lesson.id)
    }
  }

  return (
    <div className="learn-grid">
      <details className="mobile-toc">
        <summary>
          课程目录（第 {index + 1} / {LESSONS.length} 节 · {lesson.title}）
        </summary>
        <div className="mobile-toc-list">
          {LESSONS.map((item, i) => (
            <a
              key={item.id}
              href={`#/learn/${item.id}`}
              className={item.id === lesson.id ? 'is-on' : ''}
            >
              {done.includes(item.id) ? '✓ ' : `${String(i + 1).padStart(2, '0')}. `}
              {item.title}
            </a>
          ))}
        </div>
      </details>

      <aside className="side" aria-label="课程目录">
        {PARTS.map((part) => (
          <div key={part.id}>
            <p className="eyebrow">{part.stage}</p>
            {LESSONS.filter((item) => item.part === part.id).map((item) => (
              <a
                key={item.id}
                href={`#/learn/${item.id}`}
                className={item.id === lesson.id ? 'is-on' : ''}
                aria-current={item.id === lesson.id ? 'page' : undefined}
              >
                <span>{done.includes(item.id) ? '✓' : '·'}</span>
                <span>{item.title}</span>
              </a>
            ))}
          </div>
        ))}
      </aside>

      <div className="lesson-main">
        <header className="page-intro">
          <p className="eyebrow">
            {PARTS.find((part) => part.id === lesson.part)?.stage} · 第 {index + 1} / {LESSONS.length} 节 · 约 {lesson.minutes} 分钟
          </p>
          <h1>{lesson.title}</h1>
          <p className="lede">{lesson.summary}</p>
        </header>

        <LessonLab lesson={lesson} />

        <article className="article">
          {lesson.sections.map((section) => (
            <section key={section.h}>
              <h2>{section.h}</h2>
              {section.p.map((paragraph) => (
                <p key={paragraph} style={{ whiteSpace: 'pre-line' }}>
                  {parseBoldSegments(paragraph).map((seg, si) =>
                    seg.bold ? <strong key={si}>{seg.text}</strong> : <span key={si}>{seg.text}</span>,
                  )}
                </p>
              ))}
            </section>
          ))}

          <section className="example-box">
            <h3>{lesson.example.title}</h3>
            <ul>
              {lesson.example.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="example-result">{lesson.example.result}</p>
          </section>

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
                    {row.map((cell, ci) => (
                      <td key={ci}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <p className="callout">{lesson.pitfall}</p>

          {lesson.also && lesson.also.length > 0 && (
            <div className="also">
              <span className="fine">相关策略在实验台对比：</span>
              {lesson.also.map((id) => (
                <a key={id} className="chip" href={`#/lab/${id}`}>
                  {presetById(id)?.name}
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
          <p className="eyebrow">随堂小测</p>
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
                <button
                  key={choice}
                  type="button"
                  className={cls}
                  disabled={revealed}
                  onClick={() => onPick(choiceIndex)}
                >
                  {choice}
                </button>
              )
            })}
          </div>
          {revealed && <p className="why">{lesson.check.why}</p>}
          <div className="row-actions">
            {isDone ? (
              <span className="fine">✓ 本节已记入学习进度。</span>
            ) : (
              <button type="button" className="btn btn-primary" disabled={!revealed} onClick={() => mark(lesson.id)}>
                标记本节已学完
              </button>
            )}
            {revealed && next && (
              <a className="btn btn-ghost" href={`#/learn/${next.id}`}>
                下一节：{next.title}
              </a>
            )}
          </div>
        </section>

        <nav className="pager">
          {prev ? <a href={`#/learn/${prev.id}`}>← 上一节：{prev.title}</a> : <span />}
          {next ? <a href={`#/learn/${next.id}`}>下一节：{next.title} →</a> : <a href="#/quiz">全部学完，去做综合测验 →</a>}
        </nav>
      </div>
    </div>
  )
}

function LessonLab({ lesson }: { lesson: Lesson }) {
  const hasPairs = Boolean(lesson.comparePairs && lesson.comparePairs.length > 0)
  const [pairIdx, setPairIdx] = useState(0)
  const [activeTask, setActiveTask] = useState<number | null>(null)
  const [spot, setSpot] = useState(100)
  const [daysForward, setDaysForward] = useState(0)
  const [iv, setIv] = useState(DEFAULT_MARKET.iv)

  const pair = hasPairs ? lesson.comparePairs![pairIdx] : null
  const preset = presetById(lesson.preset)!

  const legs: Leg[] = useMemo(() => {
    if (pair) return pair.baseLegs.map((l, i) => ({ ...l, id: `pair-base-${pair.id}-${i}` }))
    return materialize(preset)
  }, [pair, preset])

  const ghost = useMemo(() => {
    if (!pair) return null
    const gLegs: Leg[] = pair.compareLegs.map((l, i) => ({ ...l, id: `pair-cmp-${pair.id}-${i}` }))
    const gMarket: Market = { ...DEFAULT_MARKET, ...pair.marketOverride, spot, daysForward, iv }
    return { legs: gLegs, market: gMarket, label: pair.compareLabel }
  }, [pair, spot, daysForward, iv])

  const market: Market = {
    ...DEFAULT_MARKET,
    ...(pair?.marketOverride ?? {}),
    spot,
    daysForward,
    iv,
  }

  const exp = pnlAt(legs, market, spot, nearestExpiry(legs))
  const mark = pnlAt(legs, market, spot, daysForward)
  const showNowPnl = !pair
  const tasks = pair ? pair.tryTasks : lesson.tryTasks

  function applyTask(idx: number) {
    const task = tasks[idx]
    setActiveTask(idx)
    setSpot(task.spot ?? 100)
    setDaysForward(task.daysForward ?? 0)
    setIv(task.iv ?? DEFAULT_MARKET.iv)
  }

  function resetLab() {
    setActiveTask(null)
    setSpot(100)
    setDaysForward(0)
    setIv(DEFAULT_MARKET.iv)
  }

  return (
    <section className="ticket">
      <div className="ticket-top">
        <div>
          <p className="eyebrow">互动图解 · {pair ? pair.baseLabel : preset.name}</p>
          <p>{pair ? `绿虚线对照：${pair.compareLabel}` : preset.blurb}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <strong className={`big-num ${exp >= 0 ? 'good' : 'bad'}`}>{signedUsd(exp)}</strong>
          <div className="fine">
            {expiryLabel(legs)}盈亏/股
            {showNowPnl ? ` · 当前 ${signedUsd(mark)}` : ''}
          </div>
        </div>
      </div>

      {hasPairs && (
        <div className="try-tasks" style={{ marginTop: 0, marginBottom: 10 }}>
          {lesson.comparePairs!.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={pairIdx === idx ? 'is-on' : ''}
              onClick={() => {
                setPairIdx(idx)
                setActiveTask(null)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="legend" style={{ marginBottom: 6 }}>
        <span>
          <i className="swatch" /> {expiryLabel(legs)}盈亏
        </span>
        {!pair && (
          <span>
            <i className="swatch mark" /> 今天提前平仓
          </span>
        )}
        {pair && (
          <span>
            <i className="swatch ghost" /> {pair.compareLabel}
          </span>
        )}
      </div>

      <PayoffChart
        legs={legs}
        market={market}
        ghost={ghost}
        showMarkLine={!pair}
        onSpot={(value) => {
          setActiveTask(null)
          setSpot(Math.min(140, Math.max(60, value)))
        }}
      />

      <div className="try-tasks">
        {tasks.map((task, idx) => (
          <button
            key={task.label}
            type="button"
            className={activeTask === idx ? 'is-on' : ''}
            onClick={() => applyTask(idx)}
          >
            {task.label}
          </button>
        ))}
        {(activeTask !== null || spot !== 100 || daysForward !== 0 || iv !== DEFAULT_MARKET.iv) && (
          <button type="button" onClick={resetLab}>
            恢复初始状态
          </button>
        )}
      </div>

      {pair && activeTask === null && <p className="task-takeaway">{pair.insight}</p>}
      {activeTask !== null && <p className="task-takeaway">观察重点：{tasks[activeTask].takeaway}</p>}

      <div className="sliders">
        <label className="slider">
          <span>
            拖动假设股价
            <b>
              {usd(spot, 1)}
              {daysForward > 0 ? ` · 过 ${daysForward} 天` : ''}
              {Math.abs(iv - DEFAULT_MARKET.iv) > 0.001 ? ` · IV ${(iv * 100).toFixed(0)}%` : ''}
            </b>
          </span>
          <input
            type="range"
            min={60}
            max={140}
            step={0.5}
            value={Math.min(140, Math.max(60, spot))}
            onChange={(event) => {
              setActiveTask(null)
              setSpot(Number(event.target.value))
            }}
          />
        </label>
      </div>

      <div className="row-actions" style={{ marginBottom: 0 }}>
        <a className="text-link" href={`#/lab/${lesson.preset}`}>
          去实验台自由改参数 →
        </a>
      </div>
    </section>
  )
}
