import { useEffect, useMemo, useState } from 'react'
import { LESSONS, PARTS } from '../data/lessons'
import { materialize, presetById } from '../data/presets'
import { signed } from '../lib/format'
import { DEFAULT_MARKET } from '../lib/market'
import { nearestExpiry, pnlAt } from '../lib/position'
import { useProgress } from '../state/progress'
import { MiniSpark } from './MiniSpark'
import { PayoffChart } from './PayoffChart'

function HeroTicket() {
  const legs = useMemo(() => materialize(presetById('butterfly')!), [])
  const [spot, setSpot] = useState(100)
  const [paused, setPaused] = useState(false)
  const market = { ...DEFAULT_MARKET, spot }
  const exp = pnlAt(legs, market, spot, nearestExpiry(legs))

  useEffect(() => {
    if (paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const started = performance.now()
    const loop = (now: number) => {
      setSpot(100 + Math.sin((now - started) / 900) * 11)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [paused])

  return (
    <div className="ticket hero-ticket">
      <div className="ticket-top">
        <div>
          <p className="eyebrow">多头蝶式 · 到期盈亏</p>
          <p>价格自己在走。按住图，它就停下来听你的。</p>
        </div>
        <strong className={exp >= 0 ? 'good' : 'bad'}>{signed(exp)}</strong>
      </div>
      <PayoffChart
        legs={legs}
        market={market}
        onSpot={(value) => {
          setPaused(true)
          setSpot(value)
        }}
      />
    </div>
  )
}

export function Home() {
  const { done, quizBest, reset } = useProgress()
  const next = LESSONS.find((lesson) => !done.includes(lesson.id)) ?? LESSONS[0]

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">McMillan · 主题学习台</p>
          <h1>
            期权不是公式，
            <br />
            是一张会变形的盈亏图。
          </h1>
          <p className="lede">
            按《期权投资策略》的主题，把备兑、价差、跨式、蝶式和波动率做成能拖、能算、能做题的实验。讲解是原创的，不是书摘。
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#/lab/butterfly">
              拖动这张蝶式
            </a>
            <a className="btn btn-ghost" href={`#/learn/${next.id}`}>
              {done.length ? `继续 · ${next.title}` : '从权利与义务开始'}
            </a>
          </div>
          <dl className="hero-metrics">
            <div>
              <dt>进度</dt>
              <dd>
                {done.length}/{LESSONS.length}
              </dd>
            </div>
            <div>
              <dt>策略</dt>
              <dd>21</dd>
            </div>
            <div>
              <dt>测验最好</dt>
              <dd>{quizBest || '—'}</dd>
            </div>
          </dl>
        </div>
        <HeroTicket />
      </section>

      <section className="path">
        {PARTS.map((part) => (
          <article className="part" key={part.id}>
            <div>
              <p className="eyebrow">{part.book}</p>
              <h2>{part.title}</h2>
              <p>{part.thesis}</p>
            </div>
            <div className="lesson-list">
              {LESSONS.filter((lesson) => lesson.part === part.id).map((lesson) => (
                <a className="lesson-row" href={`#/learn/${lesson.id}`} key={lesson.id}>
                  <MiniSpark presetId={lesson.preset} />
                  <span>
                    <strong>{lesson.title}</strong>
                    <small>
                      {lesson.minutes} 分钟{done.includes(lesson.id) ? ' · 已完成' : ''}
                    </small>
                  </span>
                </a>
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="trio">
        <a className="card" href="#/lab/covered-call">
          <p className="eyebrow">02</p>
          <h2>实验台</h2>
          <p>改行权价、权利金和到期日。实线是到期，虚线是今天的盯市。上方没有底的时候，会直接告诉你。</p>
        </a>
        <a className="card" href="#/greeks">
          <p className="eyebrow">Δ</p>
          <h2>希腊字母</h2>
          <p>把“涨 1 元大约赚多少”和模型重算并排。残差大的时候，就是 gamma 在说话。</p>
        </a>
        <a className="card" href="#/decide">
          <p className="eyebrow">?</p>
          <h2>决策台</h2>
          <p>方向、幅度、权利金贵不贵、能不能接受没有底。五个答案换一组策略，而不是一张背下来的表。</p>
        </a>
      </section>
      <button
        type="button"
        className="text-button"
        onClick={() => {
          if (window.confirm('清除这台浏览器里的学习进度？')) reset()
        }}
      >
        清除本机进度
      </button>
    </div>
  )
}
