export type Side = 'long' | 'short'
export type Kind = 'call' | 'put' | 'stock'

export type Leg = {
  id: string
  side: Side
  kind: Kind
  qty: number
  strike: number
  entry: number
  dte: number
}

export type Market = {
  spot: number
  iv: number
  r: number
  q: number
  daysForward: number
}

export type Greeks = {
  delta: number
  gamma: number
  vega: number
  theta: number
  rho: number
}
