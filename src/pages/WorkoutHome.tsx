import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fmtDuration, fmtRelative, today, weekStart } from '../lib/dates'
import { useAllSets, useExercises, useWorkouts } from '../lib/queries'
import { startWorkout } from '../lib/workouts'
import { IconChevron } from '../components/Icons'

export function WorkoutHome() {
  const workouts = useWorkouts()
  const sets = useAllSets()
  const exercises = useExercises(true)
  const navigate = useNavigate()

  const summary = useMemo(() => {
    const names = new Map(exercises?.map((e) => [e.id, e.name]))
    const per = new Map<string, { sets: number; volume: number; ex: string[] }>()
    for (const s of sets ?? []) {
      const p = per.get(s.workout_id) ?? { sets: 0, volume: 0, ex: [] }
      p.sets++
      p.volume += (s.weight_kg ?? 0) * (s.reps ?? 0)
      const n = names.get(s.exercise_id)
      if (n && !p.ex.includes(n)) p.ex.push(n)
      per.set(s.workout_id, p)
    }
    return per
  }, [sets, exercises])

  if (!workouts) return null
  const active = workouts.find((w) => !w.ended_at)
  const past = workouts.filter((w) => w.ended_at)
  const thisWeek = workouts.filter((w) => weekStart(w.date) === weekStart(today())).length

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{thisWeek} this week · {past.length} total</p>
          <h1 className="title">Log</h1>
        </div>
        <Link to="/settings/exercises" className="pill ink">Exercises</Link>
      </header>

      {active ? (
        <Link to={`/workout/${active.id}`} className="card" style={{ gap: 6 }}>
          <div className="row-between">
            <p className="label">In progress · {fmtDuration(Date.now() - Date.parse(active.started_at))}</p>
            <span className="badge" style={{ padding: '4px 10px' }}>Now</span>
          </div>
          <p className="serif" style={{ fontSize: 34, lineHeight: 1 }}>{active.name || 'Workout'}</p>
          <p className="small muted">{summary.get(active.id)?.ex.join(', ') || 'No sets ticked yet'}</p>
        </Link>
      ) : (
        <button className="btn block" onClick={async () => navigate(`/workout/${await startWorkout()}`)}>
          <span className="dot" />Start workout
        </button>
      )}

      <section className="section">
        <div className="section-head"><h2 className="h2">History</h2><span className="meta">{past.length} sessions</span></div>
        <div className="list">
          {past.map((w) => {
            const s = summary.get(w.id)
            return (
              <Link key={w.id} to={`/workout/${w.id}`} className="row tall">
                <div className="grow">
                  <div className="t b">{w.name || s?.ex.slice(0, 2).join(', ') || 'Workout'}</div>
                  <div className="s mono" style={{ fontSize: 12 }}>
                    {fmtRelative(w.date).toUpperCase()} · {fmtDuration(Date.parse(w.ended_at!) - Date.parse(w.started_at))} · {s?.sets ?? 0} SETS
                    {s?.volume ? ` · ${Math.round(s.volume).toLocaleString()} KG` : ''}
                  </div>
                </div>
                <IconChevron className="chev" />
              </Link>
            )
          })}
          {!past.length && <div className="empty">Finished workouts show up here.</div>}
        </div>
      </section>
    </>
  )
}
