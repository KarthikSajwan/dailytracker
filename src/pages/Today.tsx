import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { TaskCheck } from '../lib/db'
import { addDays, parseDate, weekStart } from '../lib/dates'
import { useBodyWeights, useChecks, useChecksSince, useTasks, useWorkouts } from '../lib/queries'
import { save } from '../lib/store'
import { fmtKg } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { startWorkout } from '../lib/workouts'
import { ProgressBar } from '../components/ProgressRing'
import { LogWeightSheet } from '../components/LogWeightSheet'
import { IconBolt, IconSettings, Tick } from '../components/Icons'

export function Today() {
  const date = useToday()
  const tasks = useTasks()
  const checks = useChecks(date)
  const history = useChecksSince(addDays(date, -400))
  const weights = useBodyWeights()
  const workouts = useWorkouts()
  const navigate = useNavigate()
  const [logging, setLogging] = useState(false)

  if (!tasks || !checks || !history || !weights || !workouts) return null

  const total = tasks.length
  const doneCount = tasks.filter((t) => checks[t.id]).length
  const ids = tasks.map((t) => t.id)
  const dayFull = (d: string) => total > 0 && ids.every((id) => history.get(d)?.has(id))

  let streak = 0
  let cursor = dayFull(date) ? date : addDays(date, -1)
  while (dayFull(cursor)) { streak++; cursor = addDays(cursor, -1) }

  const toggle = (taskId: string) =>
    save<TaskCheck>('task_checks', { id: `${taskId}:${date}`, task_id: taskId, date, done: !checks[taskId] })

  const monday = weekStart(date)
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const d0 = parseDate(date)
  const eyebrow = `${d0.toLocaleDateString('en-AU', { weekday: 'short' })} · ${d0.getDate()} ${d0.toLocaleDateString('en-AU', { month: 'short' })}`

  const active = workouts.find((w) => !w.ended_at)
  const todays = active ?? workouts.find((w) => w.date === date)
  const latest = weights.at(-1)

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="title">Today</h1>
        </div>
        <div className="actions">
          <span className={`badge ${streak ? '' : 'quiet'}`}><IconBolt /> {streak}-day streak</span>
          <Link to="/settings" className="icon-btn sm muted" aria-label="Settings"><IconSettings /></Link>
        </div>
      </header>

      <div className="week">
        {week.map((d) => {
          const full = dayFull(d)
          const isToday = d === date
          return (
            <div key={d}>
              <span className="l">{parseDate(d).toLocaleDateString('en-AU', { weekday: 'narrow' })}</span>
              <div className={`d ${full ? 'done' : ''} ${isToday ? 'today' : ''}`}>
                {full ? <Tick size={14} width={3} /> : parseDate(d).getDate()}
              </div>
            </div>
          )
        })}
      </div>

      <section className="card">
        <div className="grid3">
          <div>
            <p className="label">Checklist</p>
            <p className="num">{doneCount}/{total}</p>
          </div>
          <div style={{ minWidth: 0 }}>
            <p className="label">Workout</p>
            <p style={{ marginTop: 6, fontSize: 22, fontWeight: 500, letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {todays ? todays.name || 'Workout' : 'Rest'}
            </p>
          </div>
          <div>
            <p className="label">Weight</p>
            <p className="num">{latest ? fmtKg(latest.weight_kg) : '–'}<span className="unit">kg</span></p>
          </div>
        </div>
        <ProgressBar value={total ? doneCount / total : 0} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="h2">Daily checklist</h2>
          <Link to="/settings/tasks" className="meta">Edit</Link>
        </div>
        <div className="list">
          {tasks.map((t) => (
            <button key={t.id} type="button" className={`row task ${checks[t.id] ? 'done' : ''}`}
              aria-pressed={!!checks[t.id]} onClick={() => toggle(t.id)}>
              <span className={`check ${checks[t.id] ? 'done' : ''}`}><Tick /></span>
              <span className="grow t">{t.name}</span>
            </button>
          ))}
          {!tasks.length && <div className="empty">No tasks yet. <Link to="/settings/tasks" className="link">Add some</Link></div>}
        </div>
      </section>

      <div className="btn-row">
        <button className="btn grow" onClick={async () => navigate(`/workout/${active ? active.id : await startWorkout()}`)}>
          <span className="dot" />{active ? 'Resume workout' : 'Start workout'}
        </button>
        <button className="btn secondary" onClick={() => setLogging(true)}>Log weight</button>
      </div>

      {logging && <LogWeightSheet entries={weights} onClose={() => setLogging(false)} />}
    </>
  )
}
