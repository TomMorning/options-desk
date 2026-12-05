import { useMemo, useState } from 'react'
import { signed } from '../lib/format'
import { GREEKS_PRESETS, computeGreeksScenarios, type GreeksPreset } from '../lib/greeksScenarios'
import { DEFAULT_MARKET } from '../lib/market'
import { bsGreeks, type OptionKind } from '../lib/math'

export function GreeksBench() {
  const [activePreset, setActivePreset] = useState<string>(GREEKS_PRESETS[0].id)
  const [kind, setKind] = useState<OptionKind>(GREEKS_PRESETS[0].kind)
  const [side, setSide] = useState<'long' | 'short'>(GREEKS_PRESETS[0].side)
  const [spot, setSpot] = useState(GREEKS_PRESETS[0].spot)
  const [strike, setStrike] = useState(GREEKS_PRESETS[0].strike)
  const [iv, setIv] = useState(GREEKS_PRESETS[0].iv)
  const [dte, setDte] = useState(GREEKS_PRESETS[0].dte)
  const [r, setR] = useState(DEFAULT_MARKET.r)
  const [q, setQ] = useState(0)
  const [lot, setLot] = useState(true)

  const scale = lot ? 100 : 1
  const unitLabel = lot ? '1 张（100 股）' : '每股'

  const base = useMemo(
    () => bsGreeks({ S: spot, K: strike, T: Math.max(dte, 0) / 365, sigma: iv, r, q, kind }),
    [spot, strike, iv, dte, r, q, kind],
  )
  const scenarios = useMemo(
    () => computeGreeksScenarios({ spot, strike, dte, iv, r, q, kind }, side, scale),
    [spot, strike, dte, iv, r, q, kind, side, scale],
  )

  const sign = side === 'long' ? 1 : -1
  const deltaVal = sign * base.delta * scale
  const gammaVal = sign * base.gamma * scale
  const vegaVal = (sign * base.vega * scale) / 100
  const thetaVal = (sign * base.theta * scale) / 365

  function pickPreset(p: GreeksPreset) {
    setActivePreset(p.id)
    setKind(p.kind)
    setSide(p.side)
    setSpot(p.spot)
    setStrike(p.strike)
    setDte(p.dte)
    setIv(p.iv)
  }

  const presetNote = GREEKS_PRESETS.find((p) => p.id === activePreset)?.note

  return (
    <div className="bench">
      <header className="page-intro">
        <p className="eyebrow">希腊字母体检台</p>
        <h1>把四个字母翻译成实盘真金白银的涨跌</h1>
        <p className="lede">
          不用背公式。选一个典型合约，直接看“股价涨 1 元”“横盘过 1 天”“波动率变 1%”分别让你赚亏多少钱，再往下看 5 个真实市场瞬间的重算结果。
        </p>
      </header>

      <div className="bench-presets" role="group" aria-label="快捷合约预设">
        {GREEKS_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={activePreset === p.id ? 'chip is-on' : 'chip'}
            onClick={() => pickPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {presetNote && <p className="info-banner" style={{ marginTop: 0 }}>{presetNote}</p>}

      <div className="bench-grid">
        <section className="plaque">
          <div className="plaque-top">
            <div>
              <p className="eyebrow">
                {side === 'long' ? '买入' : '卖出'} · {kind === 'call' ? '看涨' : '看跌'} · {unitLabel}
              </p>
              <strong className="big-price">{(base.price * scale).toFixed(lot ? 0 : 2)} 元</strong>
              <span className="fine">
                {side === 'long' ? '开仓约需支付权利金' : '开仓约可收到权利金'}（每股 {base.price.toFixed(2)} 元）
              </span>
            </div>
            <label className="switch" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
              <input type="checkbox" checked={lot} onChange={(event) => setLot(event.target.checked)} />
              按 1 张（100 股）算真钱
            </label>
          </div>

          <div className="meters">
            <Meter
              label="Delta（方向感）"
              ratio={Math.abs(base.delta)}
              positive={deltaVal >= 0}
              text={`${signed(deltaVal, lot ? 1 : 2)} 元`}
              hint={
                lot
                  ? `股价涨 1 元约变 ${signed(deltaVal, 1)} 元（约等于持有 ${signed(deltaVal, 0)} 股正股）`
                  : `股价每涨 1 元，每股期权大约变动 ${signed(deltaVal)} 元`
              }
            />
            <Meter
              label="Theta（每日房租）"
              ratio={Math.abs(base.theta / 365) / 0.16}
              positive={thetaVal >= 0}
              text={`${signed(thetaVal)} 元/天`}
              hint={thetaVal < 0 ? '股价不动，每过 1 天大约自然蒸发这么多' : '股价不动，每过 1 天你大约多赚这么多'}
            />
            <Meter
              label="Vega（波动敏感度）"
              ratio={Math.abs(base.vega / 100) / 0.25}
              positive={vegaVal >= 0}
              text={`${signed(vegaVal)} 元`}
              hint="隐含波动率每涨 1 个百分点，合约大约变动这么多"
            />
            <Meter
              label="Gamma（加速度）"
              ratio={Math.abs(base.gamma) / 0.08}
              positive={gammaVal >= 0}
              text={signed(gammaVal, lot ? 2 : 4)}
              hint="股价再多走 1 元，Delta 本身会增加或减少的幅度"
            />
          </div>
        </section>

        <section className="controls">
          <div className="controls-row">
            <div className="seg" role="group" aria-label="期权类型">
              <button
                type="button"
                aria-pressed={kind === 'call'}
                onClick={() => {
                  setActivePreset('')
                  setKind('call')
                }}
              >
                看涨 Call
              </button>
              <button
                type="button"
                aria-pressed={kind === 'put'}
                onClick={() => {
                  setActivePreset('')
                  setKind('put')
                }}
              >
                看跌 Put
              </button>
            </div>
            <div className="seg" role="group" aria-label="买卖方向">
              <button
                type="button"
                aria-pressed={side === 'long'}
                onClick={() => {
                  setActivePreset('')
                  setSide('long')
                }}
              >
                买入（买方）
              </button>
              <button
                type="button"
                aria-pressed={side === 'short'}
                onClick={() => {
                  setActivePreset('')
                  setSide('short')
                }}
              >
                卖出（卖方）
              </button>
            </div>
          </div>

          <Slider
            label="标的价格"
            value={spot}
            min={50}
            max={150}
            step={0.5}
            format={(n) => `${n.toFixed(1)} 元`}
            onChange={(n) => {
              setActivePreset('')
              setSpot(n)
            }}
          />
          <Slider
            label="行权价"
            value={strike}
            min={60}
            max={140}
            step={1}
            format={(n) => `${n.toFixed(0)} 元`}
            onChange={(n) => {
              setActivePreset('')
              setStrike(n)
            }}
          />
          <Slider
            label="隐含波动率 (IV)"
            value={iv}
            min={0.05}
            max={0.8}
            step={0.005}
            format={(n) => `${(n * 100).toFixed(1)}%`}
            onChange={(n) => {
              setActivePreset('')
              setIv(n)
            }}
          />
          <Slider
            label="剩余到期天数"
            value={dte}
            min={1}
            max={365}
            step={1}
            format={(n) => `${n.toFixed(0)} 天`}
            onChange={(n) => {
              setActivePreset('')
              setDte(n)
            }}
          />
          <details className="advanced">
            <summary>利率与股息率（通常影响很小）</summary>
            <div className="sliders" style={{ marginTop: 10 }}>
              <Slider
                label="利率"
                value={r}
                min={0}
                max={0.08}
                step={0.005}
                format={(n) => `${(n * 100).toFixed(1)}%`}
                onChange={setR}
              />
              <Slider
                label="股息率"
                value={q}
                min={0}
                max={0.06}
                step={0.005}
                format={(n) => `${(n * 100).toFixed(1)}%`}
                onChange={setQ}
              />
            </div>
          </details>
        </section>
      </div>

      <div className="shock-wrap">
        <table className="sheet">
          <caption>5 个真实市场瞬间：用模型重新定价后，你手里的合约（{unitLabel}）会怎样？</caption>
          <thead>
            <tr>
              <th>如果市场突然发生…</th>
              <th>重算后价值</th>
              <th>实际盈亏</th>
              <th>背后发生了什么</th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((row) => (
              <tr key={row.id}>
                <td>
                  <strong>{row.title}</strong>
                </td>
                <td className="mono">{row.newPrice.toFixed(lot ? 0 : 2)} 元</td>
                <td className={`mono ${row.pnl >= 0 ? 'good' : 'bad'}`}>
                  {signed(row.pnl, lot ? 0 : 2)} 元
                  {row.pctChange !== null ? ` (${signed(row.pctChange * 100, 0)}%)` : ''}
                </td>
                <td>{row.explain}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fine">
          注意最后一行：“股价涨 2 元 + 波动率跌 15 个百分点”就是财报公布后最常见的踩坑瞬间——切换上方“财报前看涨”或默认“平值 45 天”，都能亲眼看到方向看对依然亏钱。
        </p>
      </div>
    </div>
  )
}

function Slider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (n: number) => string
  onChange: (n: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {props.label} <b>{props.format(props.value)}</b>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(event) => props.onChange(Number(event.target.value))}
      />
    </label>
  )
}

function Meter(props: { label: string; ratio: number; positive: boolean; text: string; hint: string }) {
  const width = Math.min(100, Math.max(4, props.ratio * 100))
  return (
    <div className="meter">
      <div className="meter-top">
        <span>{props.label}</span>
        <b className={props.positive ? 'good' : 'bad'}>{props.text}</b>
      </div>
      <div className="meter-track">
        <i style={{ width: `${width}%` }} className={props.positive ? 'up' : 'down'} />
      </div>
      <small>{props.hint}</small>
    </div>
  )
}
