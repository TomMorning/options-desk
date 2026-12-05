import { useMemo } from 'react'
import { materialize, presetById } from '../data/presets'
import { DEFAULT_MARKET } from '../lib/market'
import { nearestExpiry, pnlAt, spotGrid } from '../lib/position'

export function MiniSpark({ presetId }: { presetId: string }) {
  const d = useMemo(() => {
    const preset = presetById(presetId)
    if (!preset) return ''
    const legs = materialize(preset)
    const xs = spotGrid(legs, DEFAULT_MARKET.spot, 48)
    const ys = xs.map((spot) => pnlAt(legs, DEFAULT_MARKET, spot, nearestExpiry(legs)))
    const min = Math.min(...ys)
    const max = Math.max(...ys)
    const span = max - min || 1
    return xs
      .map((_, i) => {
        const px = (i / (xs.length - 1)) * 76 + 2
        const py = 28 - ((ys[i] - min) / span) * 24
        return `${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`
      })
      .join(' ')
  }, [presetId])

  return (
    <svg className="spark" viewBox="0 0 80 32" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
