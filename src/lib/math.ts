export type OptionKind = 'call' | 'put'

export type BSInput = {
  S: number
  K: number
  T: number
  sigma: number
  r: number
  q: number
  kind: OptionKind
}

export type BSResult = {
  price: number
  delta: number
  gamma: number
  vega: number
  theta: number
  rho: number
}

function erf(x: number) {
  const sign = x >= 0 ? 1 : -1
  const ax = Math.abs(x)
  const a1 = 0.254829592
  const a2 = -0.284496736
  const a3 = 1.421413741
  const a4 = -1.453152027
  const a5 = 1.061405429
  const p = 0.3275911
  const t = 1 / (1 + p * ax)
  const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax))
  return sign * y
}

export function normPdf(x: number) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)
}

export function normCdf(x: number) {
  return 0.5 * (1 + erf(x / Math.SQRT2))
}

function empty(price = 0): BSResult {
  return { price, delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 }
}

export function bsGreeks(input: BSInput): BSResult {
  const { K, sigma, r, q, kind } = input
  const S = input.S
  const T = input.T
  if (!(K > 0)) return empty()

  if (!(S > 0)) {
    if (kind === 'call') return empty(0)
    const df = T > 1e-8 ? Math.exp(-r * T) : 1
    const delta = T > 1e-8 ? -Math.exp(-q * T) : -1
    return { ...empty(K * df), delta }
  }

  if (T <= 1e-8) {
    const callItm = S > K
    const putItm = S < K
    const price = kind === 'call' ? Math.max(S - K, 0) : Math.max(K - S, 0)
    const delta =
      kind === 'call' ? (callItm ? 1 : S < K ? 0 : 0.5) : putItm ? -1 : S > K ? 0 : -0.5
    return { ...empty(price), delta }
  }

  if (sigma <= 1e-8) {
    const fwd = S * Math.exp((r - q) * T)
    const df = Math.exp(-r * T)
    const price = kind === 'call' ? df * Math.max(fwd - K, 0) : df * Math.max(K - fwd, 0)
    const delta =
      kind === 'call'
        ? fwd > K
          ? Math.exp(-q * T)
          : 0
        : fwd < K
          ? -Math.exp(-q * T)
          : 0
    return { ...empty(price), delta }
  }

  const vol = sigma * Math.sqrt(T)
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / vol
  const d2 = d1 - vol
  const discQ = Math.exp(-q * T)
  const discR = Math.exp(-r * T)
  const nd1 = normCdf(d1)
  const nd2 = normCdf(d2)
  const pdf = normPdf(d1)

  const call = S * discQ * nd1 - K * discR * nd2
  const put = K * discR * normCdf(-d2) - S * discQ * normCdf(-d1)
  const price = kind === 'call' ? call : put
  const delta = kind === 'call' ? discQ * nd1 : discQ * (nd1 - 1)
  const gamma = (discQ * pdf) / (S * vol)
  const vega = S * discQ * pdf * Math.sqrt(T)
  const theta =
    kind === 'call'
      ? (-S * discQ * pdf * sigma) / (2 * Math.sqrt(T)) -
        r * K * discR * nd2 +
        q * S * discQ * nd1
      : (-S * discQ * pdf * sigma) / (2 * Math.sqrt(T)) +
        r * K * discR * normCdf(-d2) -
        q * S * discQ * normCdf(-d1)
  const rho =
    kind === 'call' ? K * T * discR * nd2 : -K * T * discR * normCdf(-d2)

  return { price, delta, gamma, vega, theta, rho }
}

export function bsPrice(input: BSInput) {
  return bsGreeks(input).price
}
