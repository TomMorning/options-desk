import { useMemo, useState } from 'react'
import { signed } from '../lib/format'
import { bsGreeks, type OptionKind } from '../lib/math'
import { DEFAULT_MARKET } from '../lib/market'

const SHOCKS = [
  { id: 'up', name: '标的 +1', apply: (s: number, iv: number, dte: number, r: number) => ({ s: s + 1, iv, dte, r }), greek: 'delta' as const },
  { id: 'down', name: '标的 −1', apply: (s: number, iv: number, dte: number, r: number) => ({ s: s - 1, iv, dte, r }), greek: 'delta' as const },
  { id: 'iv', name: '波动率 +1 点', apply: (s: number, iv: number, dte: number, r: number) => ({ s, iv: iv + 0.01, dte, r }), greek: 'vega' as const },
  { id: 'day', name: '过 1 天', apply: (s: number, iv: number, dte: number, r: number) => ({ s, iv, dte: dte - 1, r }), greek: 'theta' as const },
  { id: 'rate', name: '利率 +1%', apply: (s: number, iv: number, dte: number, r: number) => ({ s, iv, dte, r: r + 0.01 }), greek: 'rho' as const },
]

export function GreeksBench() {
  const [kind, setKind] = useState<OptionKind>('call')
  const [side, setSide] = useState<'long' | 'short'>('long')
  const [spot, setSpot] = useState(DEFAULT_MARKET.spot)
  const [strike, setStrike] = useState(100)
  const [iv, setIv] = useState(DEFAULT_MARKET.iv)
  const [dte, setDte] = useState(45)
  const [r, setR] = useState(DEFAULT_MARKET.r)
  const [q, setQ] = useState(0)

  const base = useMemo(
    () => bsGreeks({ S: spot, K: strike, T: Math.max(dte, 0) / 365, sigma: iv, r, q, kind }),
    [spot, strike, iv, dte, r, q, kind],
  )
  const sign = side === 'long' ? 1 : -1

  return (
    <div className="bench">
      <header className="page-intro">
        <p className="eyebrow">希腊字母</p>
        <h1>尺子只能量眼前这一寸。</h1>
        <p className="lede">
          Delta、vega、theta 都是很小一步里的近似。下面每次冲击都给出两列：用希腊字母估的，以及把新价格放回模型重算的。残差就是线性尺子量不到的部分。
        </p>
      </header>

      <div className="bench-grid">
        <section className="plaque">
          <p className="eyebrow">{side === 'long' ? '买入' : '卖出'} · {kind === 'call' ? '看涨' : '看跌'}</p>
          <strong className={base.price >= 0 ? '' : 'bad'}>{base.price.toFixed(2)}</strong>
          <span>理论价 · 每股</span>
          <div className="meters">
            <Meter label="Delta" value={sign * base.delta} text={signed(sign * base.delta)} hint="标的 +1 元" />
            <Meter label="Gamma" value={sign * base.gamma} text={signed(sign * base.gamma, 4)} hint="delta 的变化" />
            <Meter label="Vega" value={sign * base.vega / 100} text={signed((sign * base.vega) / 100)} hint="波动率 +1 点" />
            <Meter label="Theta" value={sign * base.theta / 365} text={signed((sign * base.theta) / 365)} hint="过一天" />
          </div>
        </section>

        <section className="controls">
          <div className="seg" role="group" aria-label="类型">
            <button type="button" aria-pressed={kind === 'call'} onClick={() => setKind('call')}>看涨</button>
            <button type="button" aria-pressed={kind === 'put'} onClick={() => setKind('put')}>看跌</button>
          </div>
          <div className="seg" role="group" aria-label="方向">
            <button type="button" aria-pressed={side === 'long'} onClick={() => setSide('long')}>买入</button>
            <button type="button" aria-pressed={side === 'short'} onClick={() => setSide('short')}>卖出</button>
          </div>
          <Slider label="标的" value={spot} min={40} max={160} step={0.5} format={(n) => n.toFixed(1)} onChange={setSpot} />
          <Slider label="行权价" value={strike} min={60} max={140} step={1} format={(n) => n.toFixed(0)} onChange={setStrike} />
          <Slider label="波动率" value={iv} min={0.05} max={0.8} step={0.005} format={(n) => `${(n * 100).toFixed(1)}%`} onChange={setIv} />
          <Slider label="到期天数" value={dte} min={1} max={365} step={1} format={(n) => `${n.toFixed(0)} 天`} onChange={setDte} />
          <Slider label="利率" value={r} min={0} max={0.08} step={0.005} format={(n) => `${(n * 100).toFixed(1)}%`} onChange={setR} />
          <Slider label="股息率" value={q} min={0} max={0.06} step={0.005} format={(n) => `${(n * 100).toFixed(1)}%`} onChange={setQ} />
        </section>
      </div>

      <div className="shock-wrap">
        <table className="sheet">
          <caption>同样一步，近似和重算差多少</caption>
          <thead>
            <tr>
              <th>冲击</th>
              <th>希腊字母估算</th>
              <th>模型重算</th>
              <th>残差</th>
            </tr>
          </thead>
          <tbody>
            {SHOCKS.map((shock) => {
              const next = shock.apply(spot, iv, dte, r)
              const repriced = bsGreeks({
                S: next.s,
                K: strike,
                T: Math.max(next.dte, 0) / 365,
                sigma: next.iv,
                r: next.r,
                q,
                kind,
              })
              const actual = sign * (repriced.price - base.price)
              const estimate =
                shock.greek === 'delta'
                  ? sign * base.delta * (next.s - spot)
                  : shock.greek === 'vega'
                    ? (sign * base.vega) / 100
                    : shock.greek === 'theta'
                      ? (sign * base.theta) / 365
                      : (sign * base.rho) / 100
              const residual = actual - estimate
              return (
                <tr key={shock.id}>
                  <td>{shock.name}</td>
                  <td>{signed(estimate)}</td>
                  <td>{signed(actual)}</td>
                  <td className={Math.abs(residual) > 0.05 ? 'bad' : ''}>{signed(residual)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="fine">残差主要来自 gamma，以及利率、波动率变化带来的弯曲。过一天的估算把 theta 除以 365，教学上按自然日，不是交易日。</p>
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

function Meter(props: { label: string; value: number; text: string; hint: string }) {
  const width = Math.min(100, Math.abs(props.value) * (props.label === 'Gamma' ? 800 : 100))
  return (
    <div className="meter">
      <div className="meter-top">
        <span>{props.label}</span>
        <b>{props.text}</b>
      </div>
      <div className="meter-track">
        <i style={{ width: `${width}%` }} className={props.value >= 0 ? 'up' : 'down'} />
      </div>
      <small>{props.hint}</small>
    </div>
  )
}
