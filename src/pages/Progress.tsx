import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, fmtRelative, fmtShort } from '../lib/dates'
import { useAllSets, useBodyWeights, useChecksSince, useExercises, useGoals, useTasks, useWorkouts } from '../lib/queries'
import { remove } from '../lib/store'
import { dateToX, fmtKg, fmtX, movingAverage, signed } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { LineChart } from '../components/Charts'
import { LogWeightSheet } from '../components/LogWeightSheet'
import { IconArrow, IconChevron } from '../components/Icons'

const RANGES = [
  { key: '1W', days: 7 },
  { key: '1M', days: 30 },
  { key: '3M', days: 91 },
  { key: '1Y', days: 365 },
] as const

export function Progress() {
  const date = useToday()
  const weights = useBodyWeights()
  const goals = useGoals()
  const workouts = useWorkouts()
  const sets = useAllSets()
  const exercises = useExercises(true)
  const tasks = useTasks()
  const checks = useChecksSince(addDays(date, -40))
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('1M')
  const [logging, setLogging] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const pbs = useMemo(() => {
    if (!sets || !exercises || !workouts) return []
    const wDate = new Map(workouts.map((w) => [w.id, w.date]))
    const best = new Map<string, { kg: number; reps: number | null; date: string }>()
    for (const s of sets) {
      if (s.weight_kg == null || !wDate.has(s.workout_id)) continue
      const cur = best.get(s.exercise_id)
      if (!cur || s.weight_kg > cur.kg || (s.weight_kg === cur.kg && (s.reps ?? 0) > (cur.reps ?? 0)))
        best.set(s.exercise_id, { kg: s.weight_kg, reps: s.reps, date: wDate.get(s.workout_id)! })
    }
    return [...best.entries()]
      .map(([id, b]) => ({ id, name: exercises.find((e) => e.id === id)?.name ?? '?', ...b }))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [sets, exercises, workouts])

  if (!weights || !workouts || !tasks || !checks) return null

  // ---- body weight
  const r = RANGES.find((x) => x.key === range)!
  const from = addDays(date, -r.days)
  const avg = movingAverage(weights)
  const avgIn = avg.filter((a) => a.date >= from)
  const rawIn = weights.filter((w) => w.date >= from)
  const latest = weights.at(-1)
  const delta = avgIn.length > 1 ? avgIn.at(-1)!.value - avgIn[0].value : null
  const goal = goals?.find((g) => g.kind === 'weight')

  // ---- consistency: last 30 days, oldest first
  const days = Array.from({ length: 30 }, (_, i) => addDays(date, i - 29))
  const workoutDays = new Set(workouts.map((w) => w.date))
  const ids = tasks.map((t) => t.id)
  const checklistDone = (d: string) => ids.length > 0 && ids.every((id) => checks.get(d)?.has(id))
  const cells = days.map((d) => ({
    d,
    kind: d === date ? 'today' : workoutDays.has(d) ? 'full' : checklistDone(d) ? 'part' : '',
  }))
  const activeDays = days.filter((d) => workoutDays.has(d) || checklistDone(d)).length

  const entries = [...weights].reverse()

  return (
    <>
      <header className="page-head">
        <h1 className="title">Progress</h1>
        <div className="seg" role="group" aria-label="Range" style={{ flex: '0 0 auto' }}>
          {RANGES.map((x) => (
            <button key={x.key} type="button" className={range === x.key ? 'on' : ''} aria-pressed={range === x.key}
              onClick={() => setRange(x.key)}>{x.key}</button>
          ))}
        </div>
      </header>

      <section className="card">
        <div className="row-between" style={{ alignItems: 'flex-end' }}>
          <div>
            <p className="label">Body weight</p>
            <p className="big">{latest ? fmtKg(latest.weight_kg) : '–'}<span className="unit">kg</span></p>
          </div>
          {delta != null && Math.abs(delta) >= 0.05 && (
            <span className="badge" style={{ padding: '5px 10px' }}>
              <IconArrow dir={delta < 0 ? 'down' : 'up'} /> {fmtKg(Math.abs(delta))} kg
            </span>
          )}
        </div>
        <LineChart
          height={130}
          axisLabels={false}
          series={[
            { name: 'Trend', points: avgIn.map((a) => ({ x: dateToX(a.date), y: a.value })) },
            { name: 'Weigh-ins', width: 0, dots: true, opacity: 0.25, points: rawIn.map((w) => ({ x: dateToX(w.date), y: w.weight_kg })) },
          ]}
          refLines={goal ? [{ y: goal.target }] : []}
          formatX={fmtX}
          formatY={(y) => `${fmtKg(y)} kg`}
          empty="Log a weight to see your trend"
        />
        <div className="foot">
          <span>{fmtShort(from)}</span>
          {goal && <span>Goal {goal.target.toFixed(1)} kg</span>}
          <span>Today</span>
        </div>
        <button type="button" className="btn soft" onClick={() => setLogging(true)}>+ Log weight</button>
      </section>

      <section className="card tight" style={{ padding: 18 }}>
        <div className="row-between" style={{ alignItems: 'baseline' }}>
          <h2 className="h2">Consistency</h2>
          <span className="mono small muted">{activeDays} OF 30 DAYS</span>
        </div>
        <div className="heat">
          {cells.map((c) => <div key={c.d} className={c.kind} title={fmtShort(c.d)} />)}
        </div>
        <div className="legend">
          <span><i style={{ background: 'var(--ink)' }} />Workout</span>
          <span><i style={{ background: 'var(--part)' }} />Checklist only</span>
        </div>
      </section>

      <section className="section" style={{ gap: 8 }}>
        <div className="section-head">
          <h2 className="h2">Personal bests</h2>
          <Link to="/settings/exercises" className="meta">All</Link>
        </div>
        <div className="list">
          {pbs.map((p) => (
            <Link key={p.id} to={`/exercise/${p.id}`} className="row" style={{ minHeight: 46 }}>
              <span className="grow t">{p.name}</span>
              <span className="v">{fmtKg(p.kg)} kg × {p.reps ?? '–'}</span>
            </Link>
          ))}
          {!pbs.length && <div className="empty">Finish a workout to set your first bests.</div>}
        </div>
      </section>

      <section className="section" style={{ gap: 8 }}>
        <div className="section-head"><h2 className="h2">Weigh-ins</h2><span className="meta">{weights.length}</span></div>
        <div className="list">
          {entries.slice(0, showAll ? undefined : 8).map((e, i) => {
            const prev = entries[i + 1]
            const diff = prev ? e.weight_kg - prev.weight_kg : null
            return (
              <button key={e.id} type="button" className="row" style={{ minHeight: 46 }}
                onClick={() => confirm(`Delete ${fmtKg(e.weight_kg)} kg on ${fmtShort(e.date)}?`) && remove('body_weights', e.id)}>
                <span className="grow t">{fmtRelative(e.date)}</span>
                {diff != null && Math.abs(diff) >= 0.05 && <span className="mono small muted">{signed(diff)}</span>}
                <span className="v">{fmtKg(e.weight_kg)} kg</span>
              </button>
            )
          })}
          {!weights.length && <div className="empty">No weigh-ins yet.</div>}
          {!showAll && weights.length > 8 && (
            <button type="button" className="row" onClick={() => setShowAll(true)}>
              <span className="grow t muted">Show all {weights.length}</span><IconChevron className="chev" />
            </button>
          )}
        </div>
        <p className="small muted" style={{ padding: '0 4px' }}>Tap a weigh-in to delete it.</p>
      </section>

      {logging && <LogWeightSheet entries={weights} onClose={() => setLogging(false)} />}
    </>
  )
}
