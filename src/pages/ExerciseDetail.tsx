import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Exercise } from '../lib/db'
import { fmtRelative } from '../lib/dates'
import { useAllSets, useMachines, useWorkouts } from '../lib/queries'
import { patch } from '../lib/store'
import { dateToX, exerciseHistory, fmtKg, fmtX } from '../lib/stats'
import { LineChart } from '../components/Charts'
import { ExerciseForm } from '../components/ExerciseForm'
import { Sheet } from '../components/Sheet'
import { IconBack, IconChevron } from '../components/Icons'

export function ExerciseDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exercise = useLiveQuery(() => (id ? db.exercises.get(id) : undefined), [id])
  const machines = useMachines()
  const sets = useAllSets()
  const workouts = useWorkouts()
  const [editing, setEditing] = useState(false)

  const sessions = useMemo(() => {
    if (!sets || !workouts || !id) return []
    const wMap = new Map(workouts.map((w) => [w.id, w]))
    const by = new Map<string, typeof sets>()
    for (const s of sets) if (s.exercise_id === id && wMap.has(s.workout_id)) {
      if (!by.has(s.workout_id)) by.set(s.workout_id, [])
      by.get(s.workout_id)!.push(s)
    }
    return [...by.entries()]
      .map(([wid, list]) => ({ workout: wMap.get(wid)!, sets: list.sort((a, b) => a.set_no - b.set_no) }))
      .sort((a, b) => b.workout.started_at.localeCompare(a.workout.started_at))
  }, [sets, workouts, id])

  if (!exercise || !sets || !workouts) return null
  const machine = machines?.find((m) => m.id === exercise.machine_id)
  const hist = exerciseHistory(exercise.id, sets, workouts)
  const best = hist.reduce((m, h) => Math.max(m, h.top), 0)
  const best1rm = hist.reduce((m, h) => Math.max(m, h.e1rm), 0)

  return (
    <>
      <header>
        <div className="row-between">
          <button className="icon-btn" style={{ marginLeft: -12 }} onClick={() => navigate(-1)} aria-label="Back"><IconBack /></button>
          <button type="button" className="pill ghost" style={{ height: 32 }} onClick={() => setEditing(true)}>Edit</button>
        </div>
        <p className="eyebrow">{machine ? `Machine · ${machine.name}` : 'Free weight'}</p>
        <h1 className="title sm">{exercise.name}</h1>
        {(machine?.notes || exercise.notes) && (
          <p className="small muted" style={{ marginTop: 8 }}>{[machine?.notes, exercise.notes].filter(Boolean).join(' · ')}</p>
        )}
      </header>

      <section className="card">
        <div className="grid3">
          <div><p className="label">Heaviest</p><p className="num">{best ? fmtKg(best) : '–'}<span className="unit">kg</span></p></div>
          <div><p className="label">Est. 1RM</p><p className="num">{best1rm ? fmtKg(best1rm) : '–'}<span className="unit">kg</span></p></div>
          <div><p className="label">Sessions</p><p className="num">{hist.length}</p></div>
        </div>
        <LineChart
          height={150}
          series={[
            { name: 'Top set', dots: true, points: hist.map((h) => ({ x: dateToX(h.date), y: h.top })) },
            { name: 'Est. 1RM', dashed: true, width: 1.5, color: 'var(--part)', points: hist.map((h) => ({ x: dateToX(h.date), y: h.e1rm })) },
          ]}
          formatX={fmtX}
          formatY={(y) => fmtKg(y)}
          empty="Log this exercise to see progress"
        />
        <div className="legend">
          <span><i className="line" style={{ background: 'var(--ink)' }} />Top set</span>
          <span><i className="line" style={{ background: 'var(--part)' }} />Estimated 1RM</span>
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2 className="h2">History</h2><span className="meta">{sessions.length}</span></div>
        <div className="list">
          {sessions.map(({ workout, sets }) => (
            <Link key={workout.id} to={`/workout/${workout.id}`} className="row tall">
              <div className="grow">
                <div className="t b">{fmtRelative(workout.date)}{workout.name ? ` · ${workout.name}` : ''}</div>
                <div className="s mono" style={{ fontSize: 12 }}>{sets.map((s) => `${fmtKg(s.weight_kg)}×${s.reps ?? '–'}`).join('  ')}</div>
              </div>
              <IconChevron className="chev" />
            </Link>
          ))}
          {!sessions.length && <div className="empty">No sets logged yet.</div>}
        </div>
      </section>

      <button className="btn danger block" onClick={async () => {
        if (confirm(`Archive ${exercise.name}? Its history is kept but it won't appear in the picker.`)) {
          await patch<Exercise>('exercises', exercise.id, { archived: true })
          navigate('/settings/exercises')
        }
      }}>Archive exercise</button>

      {editing && (
        <Sheet title="Edit exercise" onClose={() => setEditing(false)}>
          <ExerciseForm exercise={exercise} onSaved={() => setEditing(false)} />
        </Sheet>
      )}
    </>
  )
}
