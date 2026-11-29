import { useState, type FormEvent, type ReactNode } from 'react'
import type { BodyWeight, Exercise, Goal, GoalKind, Workout, WorkoutSet } from '../lib/db'
import { addDays, daysBetween, fmtShort, toISODate } from '../lib/dates'
import { useAllSets, useBodyWeights, useChecksSince, useExercises, useGoals, useTasks, useWorkouts } from '../lib/queries'
import { newId, patch, remove, save } from '../lib/store'
import { exerciseHistory, fmtKg, movingAverage, workoutsPerWeek } from '../lib/stats'
import { useToday } from '../lib/useToday'
import { ProgressBar } from '../components/ProgressRing'
import { Sheet } from '../components/Sheet'

interface View { eyebrow: string; title: string; score: string; achieved: boolean; body: ReactNode; foot?: [string, string?] }

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const pct = (v: number) => `${Math.round(clamp(v) * 100)}%`

export function Goals() {
  const date = useToday()
  const goals = useGoals()
  const weights = useBodyWeights()
  const workouts = useWorkouts()
  const sets = useAllSets()
  const exercises = useExercises(true)
  const tasks = useTasks()
  const checks = useChecksSince(addDays(date, -40))
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<{ goal: Goal; view: View } | null>(null)

  if (!goals || !weights || !workouts || !sets || !exercises || !tasks || !checks) return null

  // Best set for an exercise, optionally only counting sets with at least `minReps` reps.
  const bestSet = (exerciseId: string | null, minReps: number | null) => {
    let best: WorkoutSet | null = null
    const live = new Set(workouts.map((w) => w.id))
    for (const s of sets)
      if (s.exercise_id === exerciseId && live.has(s.workout_id) && s.weight_kg != null && (s.reps ?? 0) >= (minReps ?? 0))
        if (!best || s.weight_kg > best.weight_kg! || (s.weight_kg === best.weight_kg && (s.reps ?? 0) > (best.reps ?? 0))) best = s
    return best
  }

  const view = (g: Goal): View => {
    if (g.kind === 'weight') {
      const avg = movingAverage(weights)
      const current = avg.at(-1)?.value ?? null
      const start = g.start_value ?? current
      const progress = current != null && start != null && start !== g.target ? (start - current) / (start - g.target) : 0
      // Projected finish from the trend over the last 4 weeks.
      let eta: string | null = null
      const recent = avg.filter((a) => a.date >= addDays(date, -28))
      if (progress < 1 && recent.length >= 4 && current != null) {
        const xs = recent.map((r) => daysBetween(recent[0].date, r.date))
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length
        const my = recent.reduce((a, r) => a + r.value, 0) / recent.length
        const slope = xs.reduce((a, x, i) => a + (x - mx) * (recent[i].value - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0)
        const left = (g.target - current) / slope
        if (Number.isFinite(left) && left > 0 && left < 730) eta = addDays(date, Math.round(left))
      }
      return {
        eyebrow: `Weight${g.target_date ? ` · by ${fmtShort(g.target_date)}` : ''}`,
        title: `Reach ${fmtKg(g.target)} kg`,
        score: pct(progress),
        achieved: progress >= 1,
        body: <ProgressBar value={progress} thick />,
        foot: [
          `${start != null ? start.toFixed(1) : '–'} → ${current != null ? current.toFixed(1) : '–'} kg`,
          progress >= 1 ? 'Reached' : current != null ? `${Math.abs(current - g.target).toFixed(1)} kg to go${eta ? ` · ~${fmtShort(eta)}` : ''}` : undefined,
        ],
      }
    }
    if (g.kind === 'workouts_per_week') {
      const weeks = workoutsPerWeek(workouts, 12, date)
      const count = weeks.at(-1)!.count
      let streak = 0
      for (let i = weeks.length - 2; i >= 0 && weeks[i].count >= g.target; i--) streak++
      if (count >= g.target) streak++
      return {
        eyebrow: 'Habit · this week',
        title: `Train ${g.target}× a week`,
        score: `${Math.min(count, 99)}/${g.target}`,
        achieved: count >= g.target,
        body: (
          <div className="segbar" style={{ gridTemplateColumns: `repeat(${g.target}, minmax(0, 1fr))` }}>
            {Array.from({ length: g.target }, (_, i) => <div key={i} className={i < count ? 'on' : i === count ? 'now' : ''} />)}
          </div>
        ),
        foot: [count >= g.target ? `Week complete · ${streak}-week streak` : `${g.target - count} more to complete the week`],
      }
    }
    if (g.kind === 'lift') {
      const ex = exercises.find((e) => e.id === g.exercise_id)
      const best = bestSet(g.exercise_id, g.target_reps)
      const bestKg = best?.weight_kg ?? 0
      const start = g.start_value ?? 0
      const progress = g.target > start ? (bestKg - start) / (g.target - start) : bestKg >= g.target ? 1 : 0
      const overall = ex ? exerciseHistory(ex.id, sets, workouts).length : 0
      return {
        eyebrow: `Strength · ${ex?.name ?? 'exercise'}`,
        title: `${fmtKg(g.target)} kg${g.target_reps ? ` for ${g.target_reps} reps` : ''}`,
        score: pct(progress),
        achieved: bestKg >= g.target,
        body: <ProgressBar value={progress} thick />,
        foot: [`${fmtKg(start)} → ${fmtKg(bestKg)} kg`, best ? `Best ${fmtKg(bestKg)} kg × ${best.reps ?? '–'}` : `${overall} sessions`],
      }
    }
    // checklist: days in the last 30 where at least target% of tasks were done
    const ids = tasks.map((t) => t.id)
    const share = (d: string) => (ids.length ? ids.filter((id) => checks.get(d)?.has(id)).length / ids.length : 0)
    const days = Array.from({ length: 30 }, (_, i) => addDays(date, i - 29))
    const hit = days.filter((d) => share(d) * 100 >= g.target - 1e-9).length
    const todayDone = ids.filter((id) => checks.get(date)?.has(id)).length
    return {
      eyebrow: 'Checklist · 30-day run',
      title: `${Math.round(g.target)}% of tasks, daily`,
      score: `${hit}/30`,
      achieved: hit >= 30,
      body: <ProgressBar value={hit / 30} thick />,
      foot: [`Today ${todayDone}/${ids.length}`, share(date) * 100 >= g.target ? 'Today counts' : undefined],
    }
  }

  const order: Record<GoalKind, number> = { weight: 0, workouts_per_week: 1, lift: 2, checklist: 3 }
  const list = [...goals].sort((a, b) => order[a.kind] - order[b.kind] || a.start_date.localeCompare(b.start_date)).map((g) => ({ goal: g, view: view(g) }))
  const achieved = list.filter((x) => x.view.achieved).length

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{list.length} active · {achieved} achieved</p>
          <h1 className="title">Goals</h1>
        </div>
        <button type="button" className="pill ink" onClick={() => setAdding(true)}>+ New</button>
      </header>

      <div className="stack">
        {list.map(({ goal, view: v }) => (
          <button type="button" key={goal.id} className="card" style={{ gap: 12 }} onClick={() => setSelected({ goal, view: v })}>
            <GoalCard v={v} />
          </button>
        ))}
        {!list.length && (
          <div className="card empty">Set a target weight, a weekly training habit, a lift to hit, or a checklist run.</div>
        )}
      </div>

      {selected && (
        <Sheet title={selected.view.title} onClose={() => setSelected(null)}>
          <div className="card" style={{ background: 'var(--paper)', marginBottom: 14 }}><GoalCard v={selected.view} /></div>
          <p className="small muted" style={{ marginBottom: 14 }}>Started {fmtShort(selected.goal.start_date)}.</p>
          <button className="btn danger block" onClick={async () => {
            if (confirm('Delete this goal?')) { await remove('goals', selected.goal.id); setSelected(null) }
          }}>Delete goal</button>
        </Sheet>
      )}

      {adding && <AddGoal onClose={() => setAdding(false)} weights={weights} exercises={exercises} sets={sets} workouts={workouts} goals={goals} />}
    </>
  )
}

function GoalCard({ v }: { v: View }) {
  return (
    <>
      <div className="goal-top">
        <div style={{ minWidth: 0 }}>
          <p className="label">{v.eyebrow}</p>
          <h2>{v.title}</h2>
        </div>
        <span className="score">{v.score}</span>
      </div>
      {v.body}
      {v.foot && (
        <div className="foot">
          <span>{v.foot[0]}</span>
          {v.foot[1] && <span>{v.foot[1]}</span>}
        </div>
      )}
    </>
  )
}

const KINDS: { kind: GoalKind; label: string }[] = [
  { kind: 'weight', label: 'Weight' },
  { kind: 'workouts_per_week', label: 'Habit' },
  { kind: 'lift', label: 'Strength' },
  { kind: 'checklist', label: 'Checklist' },
]

function AddGoal({ onClose, weights, exercises, sets, workouts, goals }: {
  onClose: () => void; weights: BodyWeight[]; exercises: Exercise[]; sets: WorkoutSet[]; workouts: Workout[]; goals: Goal[]
}) {
  const [kind, setKind] = useState<GoalKind>('weight')
  const [target, setTarget] = useState('')
  const [reps, setReps] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const live = exercises.filter((e) => !e.archived)
  const [exerciseId, setExerciseId] = useState(live[0]?.id ?? '')
  const t = parseFloat(target.replace(',', '.'))
  const valid = t > 0 && (kind !== 'lift' || !!exerciseId) && (kind !== 'checklist' || t <= 100)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    let start: number | null = null
    // Same measure the card uses for "current", so a new goal starts at 0%.
    if (kind === 'weight') start = movingAverage(weights).at(-1)?.value ?? null
    if (kind === 'lift') start = exerciseHistory(exerciseId, sets, workouts).reduce((m, h) => Math.max(m, h.top), 0)
    // One active goal per kind, except strength goals (one per lift).
    if (kind !== 'lift') {
      const old = goals.filter((g) => g.kind === kind).map((g) => g.id)
      if (old.length) await patch<Goal>('goals', old, { archived: true })
    }
    const r = parseInt(reps, 10)
    await save<Goal>('goals', {
      id: newId(), kind, title: null, target: kind === 'workouts_per_week' ? Math.round(t) : t,
      start_value: start, start_date: toISODate(new Date()), target_date: kind === 'weight' || kind === 'lift' ? targetDate || null : null,
      exercise_id: kind === 'lift' ? exerciseId : null, target_reps: kind === 'lift' && r > 0 ? r : null, archived: false,
    })
    onClose()
  }

  const label = { weight: 'Target body weight · kg', workouts_per_week: 'Workouts per week', lift: 'Target weight · kg', checklist: 'Share of tasks done each day · %' }[kind]
  const placeholder = { weight: weights.at(-1) ? `Now ${fmtKg(weights.at(-1)!.weight_kg)}` : '75', workouts_per_week: '4', lift: '60', checklist: '80' }[kind]

  return (
    <Sheet title="New goal" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="seg" style={{ marginBottom: 18 }}>
          {KINDS.map((k) => (
            <button key={k.kind} type="button" className={kind === k.kind ? 'on' : ''} onClick={() => { setKind(k.kind); setTarget('') }}>{k.label}</button>
          ))}
        </div>
        {kind === 'lift' && (
          <div className="field">
            <label htmlFor="g-ex">Exercise</label>
            {live.length ? (
              <select id="g-ex" className="input" value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
                {live.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            ) : <p className="small muted">Add an exercise first (Log → Exercises).</p>}
          </div>
        )}
        <div className="field">
          <label htmlFor="g-target">{label}</label>
          <input id="g-target" className="input mono" inputMode={kind === 'weight' || kind === 'lift' ? 'decimal' : 'numeric'} required
            value={target} onChange={(e) => setTarget(e.target.value)} placeholder={placeholder} />
        </div>
        {kind === 'lift' && (
          <div className="field">
            <label htmlFor="g-reps">For at least · reps (optional)</label>
            <input id="g-reps" className="input mono" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="8" />
          </div>
        )}
        {(kind === 'weight' || kind === 'lift') && (
          <div className="field">
            <label htmlFor="g-date">Target date (optional)</label>
            <input id="g-date" className="input mono" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </div>
        )}
        {kind !== 'lift' && goals.some((g) => g.kind === kind) && <p className="notice">This replaces your current {KINDS.find((k) => k.kind === kind)!.label.toLowerCase()} goal.</p>}
        <button className="btn block" disabled={!valid}><span className="dot" />Save goal</button>
      </form>
    </Sheet>
  )
}
