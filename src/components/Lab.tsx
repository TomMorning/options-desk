import { useEffect, useState } from 'react'
import { PRESET_GROUPS, PRESETS, materialize, presetById } from '../data/presets'
import { bound, round2, signed } from '../lib/format'
import { bsPrice } from '../lib/math'
import { DEFAULT_MARKET } from '../lib/market'
import { expiryLabel, summarize } from '../lib/position'
import type { Kind, Leg, Market, Side } from '../lib/types'
import { PayoffChart } from './PayoffChart'

function Num(props: {
  label: string
  value: number
  step: number
  min?: number
  max?: number
  onChange: (n: number) => void
}) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        type="number"
        value={Number.isFinite(props.value) ? props.value : 0}
        step={props.step}
        min={props.min}
        max={props.max}
        onChange={(event) => {
          if (Number.isFinite(event.target.valueAsNumber)) props.onChange(event.target.valueAsNumber)
        }}
      />
    </label>
  )
}

export function Lab({ routePreset }: { routePreset: string }) {
  const initial = presetById(routePreset)?.id ?? 'covered-call'
  const [presetId, setPresetId] = useState(initial)
  const [legs, setLegs] = useState<Leg[]>(() => materialize(presetById(initial)!))
  const [market, setMarket] = useState<Market>(DEFAULT_MARKET)
  const [ghost, setGhost] = useState<{ legs: Leg[]; market: Market } | null>(null)
  const [lot, setLot] = useState(false)

  useEffect(() => {
    const next = presetById(routePreset)?.id
    if (!next || next === presetId) return
    setPresetId(next)
    setLegs(materialize(presetById(next)!))
    setMarket(DEFAULT_MARKET)
    setGhost(null)
  }, [routePreset, presetId])

  const preset = presetById(presetId)
  const summary = summarize(legs, market)
  const scale = lot ? 100 : 1
  const maxDte = Math.max(30, ...legs.map((leg) => leg.dte))
  const showScale = (n: number) => (n === Infinity || n === -Infinity ? n : n * scale)

  function patch(id: string, partial: Partial<Leg>) {
    setLegs((list) => list.map((leg) => (leg.id === id ? { ...leg, ...partial } : leg)))
  }

  function reload() {
    const current = presetById(presetId)
    if (!current) return
    setLegs(materialize(current))
    setMarket(DEFAULT_MARKET)
    setGhost(null)
  }

  function align(leg: Leg) {
    if (leg.kind === 'stock') {
      patch(leg.id, { entry: round2(market.spot) })
      return
    }
    const T = Math.max(0, leg.dte - market.daysForward) / 365
    const entry =
      T <= 1e-8
        ? round2(leg.kind === 'call' ? Math.max(market.spot - leg.strike, 0) : Math.max(leg.strike - market.spot, 0))
        : round2(
            bsPrice({
              S: market.spot,
              K: leg.strike,
              T,
              sigma: market.iv,
              r: market.r,
              q: market.q,
              kind: leg.kind,
            }),
          )
    patch(leg.id, { entry })
  }

  function addLeg() {
    const strike = round2(market.spot)
    const entry = round2(
      bsPrice({
        S: market.spot,
        K: strike,
        T: 45 / 365,
        sigma: market.iv,
        r: market.r,
        q: market.q,
        kind: 'call',
      }),
    )
    setLegs((list) => [
      ...list,
      { id: crypto.randomUUID(), side: 'long', kind: 'call', qty: 1, strike, entry, dte: 45 },
    ])
  }

  const netLabel = summary.hasStock ? '净资金（含股票）' : summary.net >= 0 ? '净支付' : '净收入'

  return (
    <div className="lab">
      <header className="page-intro">
        <p className="eyebrow">实验台</p>
        <h1>把策略拖成一张图。</h1>
        <p className="lede">
          实线是{expiryLabel(legs)}的盈亏，虚线是按当前波动率重估的盯市。预设按标的 100、波动率 25% 的模型价成交，所以刚打开时盯市接近零。
        </p>
      </header>

      {!presetById(routePreset) && routePreset !== 'covered-call' && (
        <p className="info-banner">没有这个策略，已打开备兑看涨。</p>
      )}

      <div className="rail">
        {PRESET_GROUPS.map((group) => (
          <div className="rail-group" key={group}>
            <span>{group}</span>
            {PRESETS.filter((item) => item.group === group).map((item) => (
              <a key={item.id} className={item.id === presetId ? 'chip is-on' : 'chip'} href={`#/lab/${item.id}`}>
                {item.name}
              </a>
            ))}
          </div>
        ))}
      </div>

      <div className="lab-grid">
        <section className="ticket">
          <div className="ticket-top">
            <div>
              <p className="eyebrow">{preset?.chapter}</p>
              <h2>{preset?.name}</h2>
              <p>{preset?.blurb}</p>
            </div>
            <div className="legend">
              <span><i className="swatch exp" /> {expiryLabel(legs)}</span>
              <span><i className="swatch mark" /> 盯市</span>
              {ghost && <span><i className="swatch ghost" /> 对照</span>}
            </div>
          </div>
          {legs.length ? (
            <PayoffChart legs={legs} market={market} onSpot={(spot) => setMarket((m) => ({ ...m, spot }))} ghost={ghost} />
          ) : (
            <p className="empty-chart">先加一条腿，图才会出现。</p>
          )}
          <div className="scenarios">
            <button type="button" onClick={() => setMarket((m) => ({ ...m, spot: round2(m.spot * 1.08) }))}>上涨 8%</button>
            <button type="button" onClick={() => setMarket((m) => ({ ...m, spot: round2(m.spot * 0.92) }))}>下跌 8%</button>
            <button type="button" onClick={() => setMarket((m) => ({ ...m, daysForward: Math.min(maxDte, m.daysForward + 14) }))}>
              时间 +14 天
            </button>
            <button type="button" onClick={() => setMarket((m) => ({ ...m, iv: Math.min(0.8, m.iv + 0.08) }))}>波动率 +8 点</button>
            <button type="button" onClick={() => setMarket((m) => ({ ...m, iv: Math.max(0.05, m.iv - 0.08) }))}>波动率 −8 点</button>
            <button type="button" onClick={() => setGhost({ legs: legs.map((leg) => ({ ...leg })), market: { ...market } })}>
              钉住到期曲线
            </button>
            {ghost && (
              <button type="button" onClick={() => setGhost(null)}>
                拿掉对照
              </button>
            )}
            <button type="button" onClick={reload}>恢复预设</button>
          </div>
          <div className="sliders">
            <label className="slider">
              <span>标的价格 <b>{market.spot.toFixed(1)}</b></span>
              <input
                type="range"
                min={20}
                max={200}
                step={0.5}
                value={Math.min(200, Math.max(20, market.spot))}
                onChange={(event) => setMarket((m) => ({ ...m, spot: Number(event.target.value) }))}
              />
            </label>
            <label className="slider">
              <span>时间推进 <b>{market.daysForward} 天</b></span>
              <input
                type="range"
                min={0}
                max={maxDte}
                step={1}
                value={Math.min(maxDte, market.daysForward)}
                onChange={(event) => setMarket((m) => ({ ...m, daysForward: Number(event.target.value) }))}
              />
            </label>
            <label className="slider">
              <span>波动率 <b>{(market.iv * 100).toFixed(1)}%</b></span>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.005}
                value={market.iv}
                onChange={(event) => setMarket((m) => ({ ...m, iv: Number(event.target.value) }))}
              />
            </label>
          </div>
          <details className="advanced">
            <summary>利率与股息</summary>
            <div className="sliders">
              <label className="slider">
                <span>利率 <b>{(market.r * 100).toFixed(1)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={0.08}
                  step={0.005}
                  value={market.r}
                  onChange={(event) => setMarket((m) => ({ ...m, r: Number(event.target.value) }))}
                />
              </label>
              <label className="slider">
                <span>股息率 <b>{(market.q * 100).toFixed(1)}%</b></span>
                <input
                  type="range"
                  min={0}
                  max={0.06}
                  step={0.005}
                  value={market.q}
                  onChange={(event) => setMarket((m) => ({ ...m, q: Number(event.target.value) }))}
                />
              </label>
            </div>
          </details>
          <p className="ticket-note">在图上按住拖动，价格线会跟着走。越过到期日的合约，按你假设的最终价格结算，中间没有模拟路径。</p>
        </section>

        <aside className="metrics">
          <div className="mtm">
            <span>现在盯市 {lot ? '· 100 股' : '· 每股'}</span>
            <strong className={summary.mtm >= 0 ? 'good' : 'bad'}>{signed(summary.mtm * scale)}</strong>
            <span>
              {expiryLabel(legs)} {signed(summary.atExpiry * scale)}
            </span>
          </div>
          {summary.openUpside === 'loss' && (
            <p className="danger-banner">上方没有底。价格涨得越多，亏损越大。画面边缘的数字不是最大风险。</p>
          )}
          {summary.openUpside === 'profit' && (
            <p className="info-banner">上方不封顶。最大亏损有限，最大盈利要靠价格继续往有利的方向走。</p>
          )}
          <div className="metric">
            <span className="metric-label">最大盈利</span>
            <b>{bound(showScale(summary.maxProfit))}</b>
          </div>
          <div className="metric">
            <span className="metric-label">最大亏损</span>
            <b>{bound(showScale(summary.maxLoss))}</b>
          </div>
          <div className="metric">
            <span className="metric-label">{netLabel}</span>
            <b>{Math.abs(summary.net * scale).toFixed(2)}</b>
          </div>
          <div className="metric">
            <span className="metric-label">盈亏平衡</span>
            <b>{summary.breakevens.length ? summary.breakevens.map((be) => be.toFixed(1)).join(' / ') : '没有穿过零轴'}</b>
          </div>
          {summary.pop !== null && (
            <div className="metric">
              <span className="metric-label">到期盈利概率</span>
              <b>{Math.round(summary.pop * 100)}%</b>
            </div>
          )}
          {summary.pop === null && summary.mixedExpiry && (
            <p className="fine">到期日不同，这里不报胜率，避免把远月也当成已经到期。</p>
          )}
          {summary.pop !== null && <p className="fine">这是风险中性概率，不是你的真实胜率。</p>}
          <div className="greek-row">
            <span>Δ {summary.greeks.delta.toFixed(2)}</span>
            <span>Γ {summary.greeks.gamma.toFixed(3)}</span>
            <span>V {summary.greeks.vega.toFixed(2)}</span>
            <span>Θ {summary.greeks.theta.toFixed(2)}</span>
          </div>
          <p className="fine">
            标的涨 1 元，组合大约 {signed(summary.greeks.delta * scale)}。Vega 是波动率上升 1 个点，Theta 是过一天。
          </p>
          <label className="switch">
            <input type="checkbox" checked={lot} onChange={(event) => setLot(event.target.checked)} />
            按 100 股一张换算
          </label>
        </aside>
      </div>

      <div className="leg-head">
        <h2>腿</h2>
        <button type="button" className="btn btn-ghost" onClick={addLeg}>
          加一条腿
        </button>
      </div>
      <div className="legs">
        {legs.map((leg) => (
          <div className="leg" key={leg.id}>
            <div className="seg" role="group" aria-label="买卖">
              {(['long', 'short'] as Side[]).map((side) => (
                <button key={side} type="button" aria-pressed={leg.side === side} onClick={() => patch(leg.id, { side })}>
                  {side === 'long' ? '买入' : '卖出'}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="类型">
              {(['call', 'put', 'stock'] as Kind[]).map((kind) => (
                <button key={kind} type="button" aria-pressed={leg.kind === kind} onClick={() => patch(leg.id, { kind })}>
                  {kind === 'call' ? '看涨' : kind === 'put' ? '看跌' : '股票'}
                </button>
              ))}
            </div>
            {leg.kind === 'stock' ? (
              <Num label="成本" value={leg.entry} step={0.5} min={0} onChange={(entry) => patch(leg.id, { entry })} />
            ) : (
              <Num label="行权价" value={leg.strike} step={1} min={1} onChange={(strike) => patch(leg.id, { strike })} />
            )}
            {leg.kind !== 'stock' && (
              <Num label="权利金" value={leg.entry} step={0.05} min={0} onChange={(entry) => patch(leg.id, { entry })} />
            )}
            <Num label="数量（股）" value={leg.qty} step={1} min={1} max={20} onChange={(qty) => patch(leg.id, { qty })} />
            {leg.kind !== 'stock' && (
              <Num label="到期天数" value={leg.dte} step={1} min={1} max={800} onChange={(dte) => patch(leg.id, { dte })} />
            )}
            <button type="button" className="btn btn-tiny" onClick={() => align(leg)}>
              对齐模型
            </button>
            <button type="button" className="btn btn-tiny" onClick={() => setLegs((list) => list.filter((item) => item.id !== leg.id))}>
              删除
            </button>
          </div>
        ))}
      </div>
      <p className="fine">数量按股计。真实股票期权合约通常是 100 股，右侧可以按一张换算。</p>
    </div>
  )
}
