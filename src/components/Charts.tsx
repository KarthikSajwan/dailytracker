import { useEffect, useRef, useState, type PointerEvent } from 'react'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function niceTicks(min: number, max: number, count = 3) {
  if (min === max) { min -= 1; max += 1 }
  const step0 = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(step0))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)))
  return { lo, hi, ticks }
}

export interface Series {
  name: string
  points: { x: number; y: number }[]
  color?: string
  dashed?: boolean
  dots?: boolean
  width?: number
  opacity?: number
}

/** Ink line chart. The newest point of the first series gets the accent "now" dot. */
export function LineChart({
  series, refLines = [], height = 140, formatX, formatY = (v) => String(v), empty = 'No data yet', axisLabels = true,
}: {
  series: Series[]
  refLines?: { y: number; label?: string }[]
  height?: number
  formatX: (x: number) => string
  formatY?: (y: number) => string
  empty?: string
  axisLabels?: boolean
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const all = series.flatMap((s) => s.points)
  if (!all.length) return <div ref={ref} className="chart-empty" style={{ height }}>{empty}</div>

  const pad = { l: axisLabels ? 34 : 6, r: 8, t: 18, b: axisLabels ? 20 : 8 }
  const xs = all.map((p) => p.x)
  const ys = [...all.map((p) => p.y), ...refLines.map((r) => r.y)]
  let xMin = Math.min(...xs), xMax = Math.max(...xs)
  if (xMin === xMax) { xMin -= 86_400_000; xMax += 86_400_000 }
  const { lo, hi, ticks } = niceTicks(Math.min(...ys), Math.max(...ys))
  const sx = (x: number) => pad.l + ((x - xMin) / (xMax - xMin)) * (width - pad.l - pad.r)
  const sy = (y: number) => pad.t + (1 - (y - lo) / (hi - lo)) * (height - pad.t - pad.b)

  const primary = series[0]?.points ?? []
  const last = primary.at(-1)
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!primary.length) return
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    for (let i = 1; i < primary.length; i++)
      if (Math.abs(sx(primary[i].x) - px) < Math.abs(sx(primary[best].x) - px)) best = i
    setHover(best)
  }
  const hp = hover != null ? primary[hover] : null

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} onPointerMove={onMove} onPointerDown={onMove}
        onPointerLeave={() => setHover(null)} style={{ touchAction: 'pan-y' }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={sy(t)} y2={sy(t)} className="grid" />
            {axisLabels && <text x={pad.l - 6} y={sy(t)} className="axis" textAnchor="end" dominantBaseline="central">{formatY(t)}</text>}
          </g>
        ))}
        {axisLabels && (
          <>
            <text x={pad.l} y={height - 3} className="axis">{formatX(xMin)}</text>
            <text x={width - pad.r} y={height - 3} className="axis" textAnchor="end">{formatX(xMax)}</text>
          </>
        )}
        {refLines.map((r, i) => (
          <g key={i}>
            <line x1={pad.l} x2={width - pad.r} y1={sy(r.y)} y2={sy(r.y)} className="ref-line" />
            {r.label && <text x={pad.l + 2} y={sy(r.y) - 5} className="axis">{r.label}</text>}
          </g>
        ))}
        {series.map((s) => {
          if (!s.points.length) return null
          const color = s.color ?? 'var(--ink)'
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('')
          return (
            <g key={s.name} opacity={s.opacity ?? 1}>
              {s.points.length > 1 && (s.width ?? 2) > 0 && (
                <path d={d} fill="none" stroke={color} strokeWidth={s.width ?? 2}
                  strokeDasharray={s.dashed ? '4 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              )}
              {s.dots && s.points.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={2.5} fill={color} />)}
            </g>
          )
        })}
        {last && !hp && <circle cx={sx(last.x)} cy={sy(last.y)} r={6} fill="var(--accent)" stroke="var(--ink)" strokeWidth={2} />}
        {hp && (
          <g>
            <line x1={sx(hp.x)} x2={sx(hp.x)} y1={pad.t} y2={height - pad.b} className="hover-line" />
            <circle cx={sx(hp.x)} cy={sy(hp.y)} r={6} fill="var(--accent)" stroke="var(--ink)" strokeWidth={2} />
            <text x={Math.min(Math.max(sx(hp.x), pad.l + 55), width - pad.r - 55)} y={8} className="hover-label" textAnchor="middle">
              {formatX(hp.x)} · {formatY(hp.y)}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
