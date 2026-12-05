import { useMemo, useState } from 'react'
import { LESSONS, PARTS } from '../data/lessons'
import { PRESETS, materialize, presetById } from '../data/presets'
import { QUIZ } from '../data/quiz'
import { signed, signedUsd, usd } from '../lib/format'
import { DEFAULT_MARKET } from '../lib/market'
import { pnlAt } from '../lib/position'
import type { Leg } from '../lib/types'
import { useProgress } from '../state/progress'
import { PayoffChart } from './PayoffChart'

const LOT = 100

function HeroCompare() {
  const callLegs = useMemo(() => materialize(presetById('long-call')!), [])
  const stockLegs = useMemo<Leg[]>(
    () => [{ id: 'hero-stock', side: 'long', kind: 'stock', qty: 1, strike: 0, entry: 100, dte: 0 }],
    [],
  )
  const [spot, setSpot] = useState(100)
  const market = { ...DEFAULT_MARKET, spot }

  const callCost = callLegs[0].entry * LOT
  const stockCost = 100 * LOT
  const callPnl = pnlAt(callLegs, market, spot, 45) * LOT
  const stockPnl = pnlAt(stockLegs, market, spot, 45) * LOT

  const callRoi = (callPnl / callCost) * 100
  const stockRoi = (stockPnl / stockCost) * 100

  return (
    <div className="ticket">
      <div className="ticket-top">
        <div>
          <p className="eyebrow">3 秒建立第一直觉 · 买 100 股 vs 买 1 张看涨</p>
          <h2>同样的行情，盈亏形状完全不同</h2>
          <p>按住图或拖滑杆，对比“花 $10,000 买股”和“花 {usd(callCost, 0)} 买 $100 看涨”。</p>
        </div>
      </div>

      <div className="compare-grid">
        <div className="cmp-box">
          <h3>直接买 100 股股票</h3>
          <span className={`cmp-val ${stockPnl >= 0 ? 'good' : 'bad'}`}>{signedUsd(stockPnl, 0)}</span>
          <span className="cmp-sub">
            投入 $10,000 · 收益率 {signed(stockRoi, 1)}%
          </span>
        </div>
        <div className="cmp-box is-opt">
          <h3>买 1 张 $100 看涨（45 天）</h3>
          <span className={`cmp-val ${callPnl >= 0 ? 'good' : 'bad'}`}>{signedUsd(callPnl, 0)}</span>
          <span className="cmp-sub">
            投入 {usd(callCost, 0)}（最大亏损） · 收益率 {signed(callRoi, 0)}%
          </span>
        </div>
      </div>

      <div className="legend" style={{ marginBottom: 4 }}>
        <span>
          <i className="swatch" /> 买 1 张看涨（到期）
        </span>
        <span>
          <i className="swatch ghost" /> 直接买 100 股
        </span>
      </div>

      <PayoffChart
        legs={callLegs}
        market={market}
        scale={LOT}
        showMarkLine={false}
        ghost={{ legs: stockLegs, market, label: '买 100 股' }}
        onSpot={(value) => setSpot(Math.min(135, Math.max(65, value)))}
        label="买股票与买看涨期权到期盈亏对比图"
      />

      <div className="try-tasks">
        <button type="button" className={Math.abs(spot - 80) < 0.6 ? 'is-on' : ''} onClick={() => setSpot(80)}>
          大跌到 $80
        </button>
        <button type="button" className={Math.abs(spot - 100) < 0.6 ? 'is-on' : ''} onClick={() => setSpot(100)}>
          原地 $100
        </button>
        <button type="button" className={Math.abs(spot - 120) < 0.6 ? 'is-on' : ''} onClick={() => setSpot(120)}>
          大涨到 $120
        </button>
      </div>

      <div className="sliders">
        <label className="slider">
          <span>
            到期股价
            <b>{usd(spot, 1)}</b>
          </span>
          <input
            type="range"
            min={65}
            max={135}
            step={0.5}
            value={Math.min(135, Math.max(65, spot))}
            onChange={(event) => setSpot(Number(event.target.value))}
          />
        </label>
      </div>
    </div>
  )
}

export function Home() {
  const { done, quizBest, reset } = useProgress()
  const next = LESSONS.find((lesson) => !done.includes(lesson.id)) ?? LESSONS[0]
  const nextIndex = LESSONS.findIndex((lesson) => lesson.id === next.id) + 1
  const totalMinutes = LESSONS.reduce((sum, lesson) => sum + lesson.minutes, 0)

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">给美股投资者的期权入门手册</p>
          <h1>把期权画清楚，不再靠死背术语学策略</h1>
          <p className="lede">
            用买房定金、车险、打折接股票这些你本来就懂的事，配可拖动的盈亏图和手算账本，把权利金、时间损耗、备兑、价差和波动率一步步看明白。
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href={`#/learn/${next.id}`}>
              {done.length ? `继续学习 · 第 ${nextIndex} 课` : '从第 1 课开始'}
            </a>
            <a className="btn btn-ghost" href="#/lab/covered-call">
              打开策略实验台
            </a>
          </div>
          <dl className="hero-metrics">
            <div>
              <dt>课程进度</dt>
              <dd>
                {done.length}/{LESSONS.length}
              </dd>
            </div>
            <div>
              <dt>可试策略</dt>
              <dd>{PRESETS.length}</dd>
            </div>
            <div>
              <dt>测验最高分</dt>
              <dd>{quizBest ? `${quizBest}/${QUIZ.length}` : '—'}</dd>
            </div>
          </dl>
        </div>
        <HeroCompare />
      </section>

      <section>
        <div className="section-head">
          <h2>学习路线 · 四阶段 {LESSONS.length} 节</h2>
          <span className="fine">全程约 {totalMinutes} 分钟，右上角随时可查术语表</span>
        </div>
        <div className="path">
          {PARTS.map((part) => (
            <article className="part" key={part.id}>
              <div className="part-meta">
                <p className="eyebrow">{part.stage}</p>
                <h2>{part.title}</h2>
                <p>{part.thesis}</p>
              </div>
              <div className="lesson-list">
                {LESSONS.filter((lesson) => lesson.part === part.id).map((lesson) => {
                  const idx = LESSONS.findIndex((item) => item.id === lesson.id) + 1
                  const finished = done.includes(lesson.id)
                  return (
                    <a className="lesson-row" href={`#/learn/${lesson.id}`} key={lesson.id}>
                      <span className={finished ? 'lesson-num is-done' : 'lesson-num'}>
                        {finished ? '✓' : String(idx).padStart(2, '0')}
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
            </article>
          ))}
        </div>
      </section>

      <section className="trio">
        <a className="card" href="#/lab/covered-call">
          <p className="eyebrow">工具一</p>
          <h2>策略实验台</h2>
          <p>{PRESETS.length} 套常见策略自由改行权价、到期日和波动率，支持一键按 100 股看真钱，还内置财报 IV 骤降等典型踩坑情景。</p>
        </a>
        <a className="card" href="#/greeks">
          <p className="eyebrow">工具二</p>
          <h2>希腊字母体检台</h2>
          <p>把 Delta、Theta、Vega、Gamma 翻译成实盘真金白银的涨跌，亲眼看看“股价涨了为什么反而亏钱”。</p>
        </a>
        <a className="card" href="#/decide">
          <p className="eyebrow">工具三</p>
          <h2>按观点选策略</h2>
          <p>选出你对方向、幅度、期权贵贱和亏损底线的真实想法，直接匹配对应结构，并提醒哪些想法互相打架。</p>
        </a>
      </section>

      <button
        type="button"
        className="text-button"
        onClick={() => {
          if (window.confirm('确定清除这台浏览器里保存的学习进度和测验成绩？')) reset()
        }}
      >
        清除本机学习进度
      </button>
    </div>
  )
}
