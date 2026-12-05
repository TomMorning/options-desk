export function signed(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  const zero = Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n
  const v = zero.toFixed(digits)
  return zero > 0 ? `+${v}` : v
}

export function usd(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  const zero = Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n
  return zero < 0 ? `-$${Math.abs(zero).toFixed(digits)}` : `$${zero.toFixed(digits)}`
}

export function signedUsd(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  const zero = Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n
  if (zero > 0) return `+$${zero.toFixed(digits)}`
  if (zero < 0) return `-$${Math.abs(zero).toFixed(digits)}`
  return `$${(0).toFixed(digits)}`
}

export function bound(n: number) {
  if (n === Infinity) return '不封顶'
  if (n === -Infinity) return '亏损无上限'
  return signed(n)
}

export function boundUsd(n: number, digits = 2) {
  if (n === Infinity) return '不封顶'
  if (n === -Infinity) return '亏损无上限'
  return signedUsd(n, digits)
}

export function pct(n: number) {
  return `${Math.round(n * 100)}%`
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}

export function tooltipWidth(lines: string[]) {
  const longest = lines.reduce((max, line) => {
    let px = 0
    for (const ch of line) {
      px += /[^\x00-\xff]/.test(ch) ? 12.6 : 7.6
    }
    return Math.max(max, px)
  }, 0)
  return Math.max(156, Math.ceil(longest + 26))
}

export function parseBoldSegments(text: string): { text: string; bold: boolean }[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter((part) => part.length > 0)
  return parts.map((part) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? { text: part.slice(2, -2), bold: true }
      : { text: part, bold: false },
  )
}
