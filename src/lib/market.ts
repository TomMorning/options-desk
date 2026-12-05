import type { Market } from './types'

export const ASSUMPTIONS = {
  spot: 100,
  iv: 0.25,
  r: 0.03,
  q: 0,
}

export const DEFAULT_MARKET: Market = {
  ...ASSUMPTIONS,
  daysForward: 0,
}
