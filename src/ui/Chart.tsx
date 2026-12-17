import { useState } from 'react'
import { shortDate } from '../logic/dates'

export interface Point { date: string; value: number; text: string }

const W = 340, H = 170, L = 38, R = 14, T = 20, B = 26

function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

/** One line over time. `dots` draws raw values behind a smoother line. Tap or use arrow keys for values. */
export function LineChart({ points, dots, unit, label }: { points: Point[]; dots?: Point[]; unit: string; label: string }) {
  const [at, setAt] = useState<number | null>(null)
  const all = [...points, ...(dots ?? [])]
  let lo = Math.min(...all.map((p) => p.value)), hi = Math.max(...all.map((p) => p.value))
  const room = Math.max((hi - lo) * 0.15, hi * 0.03, 1)
  lo = Math.max(0, lo - room); hi += room
  const t = (d: string) => Date.parse(d)
  const t0 = t(points[0].date), t1 = t(points[points.length - 1].date)
  const x = (d: string) => (t1 === t0 ? (L + W - R) / 2 : L + ((t(d) - t0) / (t1 - t0)) * (W - L - R))
  const y = (v: number) => H - B - ((v - lo) / (hi - lo)) * (H - T - B)
  const pick = at === null ? points.length - 1 : Math.min(at, points.length - 1)
  const p = points[pick]
  const nearest = (clientX: number, box: DOMRect) => {
    const px = ((clientX - box.left) / box.width) * W
    return points.reduce((m, q, i) => (Math.abs(x(q.date) - px) < Math.abs(x(points[m].date) - px) ? i : m), 0)
  }
  return (
    <figure className="chart">
      <figcaption><strong>{p.text}</strong><span>{shortDate(p.date)}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={points.length - 1}
        aria-valuenow={pick} aria-valuetext={`${shortDate(p.date)}: ${p.text}`}
        onPointerDown={(e) => setAt(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerMove={(e) => setAt(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
          if (d) { e.preventDefault(); setAt(Math.max(0, Math.min(points.length - 1, pick + d))) }
        }}>
        <text x={L - 8} y={10} textAnchor="end">{unit}</text>
        {ticks(lo, hi).map((v) => (
          <g key={v}><line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>
        ))}
        <text x={L} y={H - 6}>{shortDate(points[0].date)}</text>
        {t1 !== t0 && <text x={W - R} y={H - 6} textAnchor="end">{shortDate(points[points.length - 1].date)}</text>}
        {dots?.map((d) => <circle key={d.date} className="raw" cx={x(d.date)} cy={y(d.value)} r="3" />)}
        <polyline className="line" points={points.map((q) => `${x(q.date)},${y(q.value)}`).join(' ')} />
        <line className="cross" x1={x(p.date)} x2={x(p.date)} y1={T} y2={H - B} />
        <circle className="dot" cx={x(p.date)} cy={y(p.value)} r="5" />
      </svg>
    </figure>
  )
}

export function WeekBars({ weeks, goal }: { weeks: { label: string; value: number }[]; goal: number }) {
  return (
    <ol className="bars" aria-label="Sessions done per week">
      {weeks.map((w) => (
        <li key={w.label} aria-label={`${w.label}: ${w.value} of ${goal}`}>
          <b aria-hidden="true">{w.value}</b>
          <span className="bar" aria-hidden="true"><i style={{ height: `${(Math.min(goal, w.value) / goal) * 100}%` }} /></span>
          <small aria-hidden="true">{w.label}</small>
        </li>
      ))}
    </ol>
  )
}
