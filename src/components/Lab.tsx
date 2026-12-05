import { useEffect, useState } from 'react'
import { PRESET_GROUPS, PRESETS, RISK_META, materialize, presetById } from '../data/presets'
import { boundUsd, round2, signed, signedUsd, usd } from '../lib/format'
import { DEFAULT_MARKET } from '../lib/market'
import { bsPrice } from '../lib/math'
import { expiryLabel, nearestExpiry, summarize, switchLegKind } from '../lib/position'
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
          let next = event.target.valueAsNumber
          if (!Number.isFinite(next)) return
          if (props.min !== undefined) next = Math.max(props.min, next)
          if (props.max !== undefined) next = Math.min(props.max, next)
          props.onChange(next)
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
  const [ghost, setGhost] = useState<{ legs: Leg[]; market: Market; label?: string } | null>(null)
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
  const scale = lot ? 100 : 1
  const unitText = lot ? '1 张（100 股）' : '每股'
  const maxDte = Math.max(30, ...legs.map((leg) => leg.dte))
  const nearDte = nearestExpiry(legs)
  const timeLimit = nearDte > 0 ? nearDte : maxDte
  const effectiveDays = Math.min(market.daysForward, timeLimit)
  const activeMarket = effectiveDays === market.daysForward ? market : { ...market, daysForward: effectiveDays }
  const summary = summarize(legs, activeMarket)
  const showScale = (n: number) => (n === Infinity || n === -Infinity ? n : n * scale)

  function patch(id: string, partial: Partial<Leg>) {
    setLegs((list) => list.map((leg) => (leg.id === id ? { ...leg, ...partial } : leg)))
  }

  function changeKind(id: string, nextKind: Kind) {
    setLegs((list) => list.map((leg) => (leg.id === id ? switchLegKind(leg, nextKind, activeMarket) : leg)))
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
      patch(leg.id, { entry: round2(activeMarket.spot) })
      return
    }
    const T = Math.max(0, leg.dte - activeMarket.daysForward) / 365
    const entry =
      T <= 1e-8
        ? round2(
            leg.kind === 'call' ? Math.max(activeMarket.spot - leg.strike, 0) : Math.max(leg.strike - activeMarket.spot, 0),
          )
        : round2(
            bsPrice({
              S: activeMarket.spot,
              K: leg.strike,
              T,
              sigma: activeMarket.iv,
              r: activeMarket.r,
              q: activeMarket.q,
              kind: leg.kind,
            }),
          )
    patch(leg.id, { entry })
  }

  function addLeg() {
    const strike = round2(activeMarket.spot)
    const dte = Math.max(45, Math.ceil(activeMarket.daysForward) + 45)
    const T = Math.max(0, dte - activeMarket.daysForward) / 365
    const entry = round2(
      bsPrice({
        S: activeMarket.spot,
        K: strike,
        T,
        sigma: activeMarket.iv,
        r: activeMarket.r,
        q: activeMarket.q,
        kind: 'call',
      }),
    )
    setLegs((list) => [
      ...list,
      { id: crypto.randomUUID(), side: 'long', kind: 'call', qty: 1, strike, entry, dte },
    ])
  }

  const netLabel = summary.hasStock ? '净投入资金（含股票）' : summary.net >= 0 ? '开仓净支出' : '开仓净收权利金'
  const riskBadge = legs.length ? RISK_META[summary.risk] : null

  return (
    <div className="lab">
      <header className="page-intro">
        <p className="eyebrow">策略实验台</p>
        <h1>自由调整参数，看懂到期与今天的盈亏</h1>
        <p className="lede">
          黑色实线是{expiryLabel(legs)}的结果，橙色虚线是今天提前平仓大约盈亏。预设默认以美股标的 $100、波动率 25% 成交，刚打开时盈亏接近 $0。
        </p>
      </header>

      {!presetById(routePreset) && routePreset !== 'covered-call' && (
        <p className="info-banner">没有找到这个策略，已为你打开备兑看涨。</p>
      )}

      <div className="rail" aria-label="策略分类">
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
              <div className="rec-head">
                <h2 style={{ margin: 0 }}>{preset?.name}</h2>
                {riskBadge && <span className={riskBadge.cls}>{riskBadge.label}</span>}
              </div>
              <p>{preset?.blurb}</p>
            </div>
            <div className="legend">
              <span>
                <i className="swatch" /> {expiryLabel(legs)}盈亏
              </span>
              <span>
                <i className="swatch mark" /> 今天提前平仓
              </span>
              {ghost && (
                <span>
                  <i className="swatch ghost" /> {ghost.label || '已钉住对照'}
                </span>
              )}
            </div>
          </div>

          {legs.length ? (
            <PayoffChart
              legs={legs}
              market={activeMarket}
              scale={scale}
              onSpot={(spot) => setMarket((m) => ({ ...m, spot: Math.min(180, Math.max(40, spot)) }))}
              ghost={ghost}
              label={`${preset?.name ?? '自定义策略'}盈亏图`}
            />
          ) : (
            <p className="empty-chart">请先在下方添加至少一条合约，盈亏图才会显示。</p>
          )}

          <div className="scenarios">
            <button type="button" onClick={() => setMarket((m) => ({ ...m, spot: round2(m.spot * 1.08) }))}>
              大涨 8%
            </button>
            <button type="button" onClick={() => setMarket((m) => ({ ...m, spot: round2(m.spot * 0.92) }))}>
              大跌 8%
            </button>
            <button
              type="button"
              onClick={() => setMarket((m) => ({ ...m, daysForward: Math.min(timeLimit, m.daysForward + 14) }))}
            >
              横盘 +14 天
            </button>
            {nearDte > 2 && (
              <button
                type="button"
                onClick={() => setMarket((m) => ({ ...m, daysForward: Math.max(0, nearDte - 2) }))}
              >
                临近到期（剩 2 天）
              </button>
            )}
            <button
              type="button"
              onClick={() => setMarket((m) => ({ ...m, iv: Math.max(0.05, round2(m.iv - 0.15)) }))}
            >
              财报后 IV 骤降 (−15%)
            </button>
            <button
              type="button"
              onClick={() => setMarket((m) => ({ ...m, iv: Math.min(0.8, round2(m.iv + 0.1)) }))}
            >
              恐慌 IV 飙升 (+10%)
            </button>
            <button
              type="button"
              onClick={() =>
                setGhost({ legs: legs.map((leg) => ({ ...leg })), market: { ...activeMarket }, label: '旧参数对照' })
              }
            >
              钉住当前曲线作对比
            </button>
            {ghost && (
              <button type="button" onClick={() => setGhost(null)}>
                清除对比线
              </button>
            )}
            <button type="button" onClick={reload}>
              恢复初始参数
            </button>
          </div>

          <div className="sliders">
            <label className="slider">
              <span>
                标的价格 <b>{usd(market.spot, 1)}</b>
              </span>
              <input
                type="range"
                min={40}
                max={180}
                step={0.5}
                value={Math.min(180, Math.max(40, market.spot))}
                onChange={(event) => setMarket((m) => ({ ...m, spot: Number(event.target.value) }))}
              />
            </label>
            <label className="slider">
              <span>
                时间推进 <b>已过 {effectiveDays} 天</b>
              </span>
              <input
                type="range"
                min={0}
                max={timeLimit}
                step={1}
                value={effectiveDays}
                onChange={(event) => setMarket((m) => ({ ...m, daysForward: Number(event.target.value) }))}
              />
            </label>
            <label className="slider">
              <span>
                隐含波动率 (IV) <b>{(market.iv * 100).toFixed(1)}%</b>
              </span>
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
            <summary>进阶参数（无风险利率与股息率）</summary>
            <div className="sliders">
              <label className="slider">
                <span>
                  利率 <b>{(market.r * 100).toFixed(1)}%</b>
                </span>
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
                <span>
                  股息率 <b>{(market.q * 100).toFixed(1)}%</b>
                </span>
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
          <p className="ticket-note">
            在图上按住左右拖动即可模拟股价变化。图表和右侧数字均按当前单位（{unitText}）同步显示。
          </p>
        </section>

        <aside className="metrics">
          <div className="mtm">
            <span>今天提前平仓盈亏 · {unitText}</span>
            <strong className={summary.mtm >= 0 ? 'good' : 'bad'}>{signedUsd(summary.mtm * scale)}</strong>
            <span>
              {expiryLabel(legs)}盈亏 {signedUsd(summary.atExpiry * scale)}
            </span>
          </div>

          {summary.openUpside === 'loss' && (
            <p className="danger-banner">
              风险警示：股价暴涨时亏损无上限。图表最右侧只是坐标画到头了，真实亏损还会继续扩大。
            </p>
          )}
          {summary.openUpside === 'profit' && summary.risk === 'capped' && (
            <p className="info-banner">上涨盈利不封顶，最大亏损已锁死；需要股价走出足够涨幅覆盖成本。</p>
          )}
          {summary.openUpside === 'profit' && summary.risk === 'stock-down' && (
            <p className="info-banner">上涨盈利不封顶，但股价下跌时仍会承受类似直接持股的亏损。</p>
          )}

          <div className="metric">
            <span className="metric-label">最大盈利</span>
            <b className={summary.maxProfit > 0 ? 'good' : ''}>{boundUsd(showScale(summary.maxProfit))}</b>
          </div>
          <div className="metric">
            <span className="metric-label">最大亏损</span>
            <b className={summary.maxLoss < 0 ? 'bad' : ''}>{boundUsd(showScale(summary.maxLoss))}</b>
          </div>
          <div className="metric">
            <span className="metric-label">{netLabel}</span>
            <b>{usd(Math.abs(summary.net) * scale, 2)}</b>
          </div>
          <div className="metric">
            <span className="metric-label">盈亏平衡点</span>
            <b>{summary.breakevens.length ? summary.breakevens.map((be) => `$${be.toFixed(1)}`).join(' / ') : '无打平点'}</b>
          </div>
          {summary.pop !== null && (
            <div className="metric">
              <span className="metric-label">模型估算到期盈利概率</span>
              <b>{Math.round(summary.pop * 100)}%</b>
            </div>
          )}
          {summary.pop === null && summary.mixedExpiry && (
            <p className="fine">包含不同到期日，这里不估算到期盈利概率，避免把远月当成同时到期。</p>
          )}

          <div className="greek-row">
            <span>Δ {signed(summary.greeks.delta * scale, lot ? 1 : 2)}</span>
            <span>Γ {(summary.greeks.gamma * scale).toFixed(lot ? 2 : 3)}</span>
            <span>V {signed(summary.greeks.vega * scale)}</span>
            <span>Θ {signed(summary.greeks.theta * scale)}</span>
          </div>
          <p className="fine" style={{ marginTop: 8 }}>
            按{unitText}估算：股价涨 $1 约变 {signedUsd(summary.greeks.delta * scale)}；横盘过 1 天约变{' '}
            {signedUsd(summary.greeks.theta * scale)}；波动率涨 1% 约变 {signedUsd(summary.greeks.vega * scale)}。
          </p>

          <label className="switch">
            <input type="checkbox" checked={lot} onChange={(event) => setLot(event.target.checked)} />
            按 1 张（100 股）看真钱
          </label>
        </aside>
      </div>

      <div className="leg-head">
        <h2>合约明细</h2>
        <button type="button" className="btn btn-ghost" onClick={addLeg}>
          + 添加一条合约
        </button>
      </div>
      <div className="legs">
        {legs.map((leg) => (
          <div className="leg" key={leg.id}>
            <div className="seg" role="group" aria-label="买卖方向">
              {(['long', 'short'] as Side[]).map((side) => (
                <button key={side} type="button" aria-pressed={leg.side === side} onClick={() => patch(leg.id, { side })}>
                  {side === 'long' ? '买入' : '卖出'}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="合约类型">
              {(['call', 'put', 'stock'] as Kind[]).map((kind) => (
                <button key={kind} type="button" aria-pressed={leg.kind === kind} onClick={() => changeKind(leg.id, kind)}>
                  {kind === 'call' ? '看涨' : kind === 'put' ? '看跌' : '股票'}
                </button>
              ))}
            </div>
            {leg.kind === 'stock' ? (
              <Num label="持股成本 ($)" value={leg.entry} step={0.5} min={0} onChange={(entry) => patch(leg.id, { entry })} />
            ) : (
              <Num label="行权价 ($)" value={leg.strike} step={1} min={1} onChange={(strike) => patch(leg.id, { strike })} />
            )}
            {leg.kind !== 'stock' && (
              <Num label="权利金 ($/股)" value={leg.entry} step={0.05} min={0} onChange={(entry) => patch(leg.id, { entry })} />
            )}
            <Num label="份数" value={leg.qty} step={1} min={1} max={20} onChange={(qty) => patch(leg.id, { qty })} />
            {leg.kind !== 'stock' && (
              <Num label="到期天数" value={leg.dte} step={1} min={1} max={800} onChange={(dte) => patch(leg.id, { dte })} />
            )}
            <button type="button" className="btn-tiny" onClick={() => align(leg)}>
              {leg.kind === 'stock' ? '设为当前股价' : '按模型重算权利金'}
            </button>
            <button
              type="button"
              className="btn-tiny"
              onClick={() => setLegs((list) => list.filter((item) => item.id !== leg.id))}
            >
              删除
            </button>
          </div>
        ))}
      </div>
      <p className="fine" style={{ marginTop: 10 }}>
        份数 1 代表 1 股（勾选“按 1 张 100 股”后自动同步成 1 张标准期权合约 / 100 股股票）。切换股票或期权类型时会自动匹配合理默认值。
      </p>
    </div>
  )
}
