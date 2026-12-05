export function signed(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  const v = n.toFixed(digits)
  return n > 0 ? `+${v}` : v
}

export function bound(n: number) {
  if (n === Infinity) return '没有上限'
  if (n === -Infinity) return '没有下限'
  return signed(n)
}

export function pct(n: number) {
  return `${Math.round(n * 100)}%`
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}
