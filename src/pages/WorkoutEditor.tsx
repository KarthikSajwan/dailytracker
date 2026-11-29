import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Exercise, Machine, Workout, WorkoutSet } from '../lib/db'
import { fmtDuration, fmtShort, parseDate, toISODate } from '../lib/dates'
import { lastSessionSets, useAllSets, useExercises, useMachines, useSets, useWorkout } from '../lib/queries'
import { patch, remove } from '../lib/store'
import { fmtKg } from '../lib/stats'
import { addExercise, addSet, deleteWorkout, finishWorkout, repeatWorkout } from '../lib/workouts'
import { Sheet } from '../components/Sheet'
import { ExerciseForm } from '../components/ExerciseForm'
import { IconBack, IconChevron, IconDots, Tick } from '../components/Icons'

const REST_SECONDS = 90
// Kept outside React so the rest timer survives leaving and re-opening the screen.
let restState: { endsAt: number; total: number } | null = null

export function WorkoutEditor() {
  const { id } = useParams()
  const workout = useWorkout(id)
  const sets = useSets(id)
  const exercises = useExercises(true)
  const machines = useMachines()
  const navigate = useNavigate()
  const [picking, setPicking] = useState(false)
  const [openEx, setOpenEx] = useState<string | null>(null)
  const [rest, setRestRaw] = useState(restState)
  const setRest = (r: typeof restState) => { restState = r; setRestRaw(r) }

  const groups = useMemo(() => {
    const order: string[] = []
    const map = new Map<string, WorkoutSet[]>()
    for (const s of sets ?? []) {
      if (!map.has(s.exercise_id)) { map.set(s.exercise_id, []); order.push(s.exercise_id) }
      map.get(s.exercise_id)!.push(s)
    }
    for (const list of map.values()) list.sort((a, b) => a.set_no - b.set_no)
    return order.map((exId) => ({ exId, sets: map.get(exId)! }))
  }, [sets])

  if (workout === undefined || !sets || !exercises) return null
  if (!workout || workout.deleted) {
    return <div className="empty">Workout not found. <Link to="/workout" className="link">Back</Link></div>
  }

  const active = !workout.ended_at
  const doneSets = sets.filter((s) => s.done).length
  // Expanded exercise: the one picked, else the first with sets still to do, else the last one.
  const expanded = groups.some((g) => g.exId === openEx)
    ? openEx
    : (groups.find((g) => g.sets.some((s) => !s.done)) ?? groups.at(-1))?.exId

  const onFinish = async () => {
    const pending = sets.filter((s) => !s.done).length
    if (!doneSets) {
      if (confirm('No sets ticked. Discard this workout?')) { await deleteWorkout(workout.id, sets); navigate('/workout') }
      return
    }
    if (pending && !confirm(`${pending} unticked set${pending > 1 ? 's' : ''} will be dropped. Finish workout?`)) return
    setRest(null)
    await finishWorkout(workout.id, sets)
    navigate('/workout')
  }
  const onDelete = async () => {
    if (!confirm(active ? 'Discard this workout?' : 'Delete this workout? This cannot be undone.')) return
    setRest(null)
    await deleteWorkout(workout.id, sets)
    navigate('/workout')
  }

  const d = parseDate(workout.date)
  const eyebrow = active
    ? `In progress · ${doneSets} set${doneSets === 1 ? '' : 's'} done`
    : `${d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })} · ${doneSets} sets`

  return (
    <>
      <header className="wk-head">
        <button className="icon-btn" onClick={() => navigate('/workout')} aria-label="Back"><IconBack /></button>
        {active ? <Timer since={workout.started_at} /> : (
          <span className="timer">{fmtDuration(Date.parse(workout.ended_at!) - Date.parse(workout.started_at))}</span>
        )}
        {active
          ? <button className="pill" onClick={onFinish}>Finish</button>
          : <button className="pill ghost" onClick={async () => navigate(`/workout/${await repeatWorkout(workout, sets)}`)}>Repeat</button>}
      </header>

      <div style={{ padding: '0 4px' }}>
        <p className="eyebrow">{eyebrow}</p>
        <WorkoutName workout={workout} />
      </div>

      {groups.map((g) => {
        const ex = exercises.find((e) => e.id === g.exId)
        const machine = machines?.find((m) => m.id === ex?.machine_id)
        return g.exId === expanded ? (
          <ExerciseCard key={g.exId} workout={workout} exercise={ex} machine={machine} sets={g.sets}
            onTicked={() => setRest({ endsAt: Date.now() + REST_SECONDS * 1000, total: REST_SECONDS })} />
        ) : (
          <CollapsedExercise key={g.exId} exercise={ex} machine={machine} sets={g.sets} onOpen={() => setOpenEx(g.exId)} />
        )
      })}

      {!groups.length && <div className="card empty">Add your first exercise. Sets pre-fill from your last session.</div>}

      <button className="btn outline block" onClick={() => setPicking(true)}>+ Add exercise</button>
      <button className="btn danger block" onClick={onDelete}>{active ? 'Discard workout' : 'Delete workout'}</button>

      {active && rest && <RestBar rest={rest} onChange={setRest} />}

      {picking && (
        <ExercisePicker
          exclude={groups.map((g) => g.exId)}
          onClose={() => setPicking(false)}
          onPick={async (exId) => { setPicking(false); await addExercise(workout.id, exId); setOpenEx(exId) }}
        />
      )}
    </>
  )
}

function WorkoutName({ workout }: { workout: Workout }) {
  const [name, setName] = useState(workout.name ?? '')
  const [seen, setSeen] = useState(workout.name)
  if (seen !== workout.name) { setSeen(workout.name); setName(workout.name ?? '') }
  return (
    <input className="title-input" value={name} placeholder="Name it…" aria-label="Workout name"
      onChange={(e) => setName(e.target.value)}
      onBlur={() => { const v = name.trim() || null; if (v !== workout.name) void patch<Workout>('workouts', workout.id, { name: v }) }}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
  )
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

const clock = (secs: number) => {
  const s = Math.max(0, Math.round(secs))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`
}

function Timer({ since }: { since: string }) {
  const now = useNow()
  return <span className="timer">{clock((now - Date.parse(since)) / 1000)}</span>
}

function RestBar({ rest, onChange }: { rest: NonNullable<typeof restState>; onChange: (r: typeof restState) => void }) {
  const now = useNow(250)
  const left = (rest.endsAt - now) / 1000
  useEffect(() => {
    if (left <= 0) onChange(null)
  }, [left, onChange])
  if (left <= 0) return null
  return (
    <div className="rest" role="timer" aria-label="Rest timer">
      <div className="rest-inner">
        <span className="lbl">REST</span>
        <span className="time">{clock(left)}</span>
        <span className="sp" />
        <button type="button" className="b" onClick={() => onChange({ endsAt: rest.endsAt + 15000, total: rest.total + 15 })}>+15s</button>
        <button type="button" className="b go" onClick={() => onChange(null)}>Skip</button>
        <div className="prog" style={{ width: `${Math.max(0, Math.min(1, 1 - left / rest.total)) * 100}%` }} />
      </div>
    </div>
  )
}

const setsSummary = (sets: WorkoutSet[]) => {
  if (!sets.length) return 'No sets'
  const top = sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a))
  const reps = top.reps ?? '–'
  return `${sets.length} × ${reps}${top.weight_kg != null ? ` · ${fmtKg(top.weight_kg)} kg` : ''}`
}

function CollapsedExercise({ exercise, machine, sets, onOpen }: { exercise?: Exercise; machine?: Machine; sets: WorkoutSet[]; onOpen: () => void }) {
  const done = sets.filter((s) => s.done).length
  const all = done === sets.length && sets.length > 0
  return (
    <button type="button" className="ex-row" onClick={onOpen}>
      <span style={{ minWidth: 0 }}>
        <span className="name" style={{ display: 'block' }}>{exercise?.name ?? 'Deleted exercise'}</span>
        <span className="sub" style={{ display: 'block' }}>
          {[machine ? 'Machine' : null, setsSummary(sets), done && !all ? `${done}/${sets.length} done` : null].filter(Boolean).join(' · ')}
        </span>
      </span>
      {all ? <span className="tick"><Tick /></span> : <IconChevron className="chev" style={{ color: 'var(--muted)' }} />}
    </button>
  )
}

function ExerciseCard({ workout, exercise, machine, sets, onTicked }: {
  workout: Workout; exercise?: Exercise; machine?: Machine; sets: WorkoutSet[]; onTicked: () => void
}) {
  const [menu, setMenu] = useState(false)
  const last = useLiveQuery(
    () => (exercise ? lastSessionSets(exercise.id, workout.id) : Promise.resolve(null)),
    [exercise?.id, workout.id],
  )
  const top = last?.sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a))
  const notes = [machine?.name, machine?.notes, exercise?.notes].filter(Boolean).join(' · ')

  return (
    <section className="card tight">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>{exercise?.name ?? 'Deleted exercise'}</h2>
            {machine && <span className="chip">Machine</span>}
          </div>
          <p className="small muted" style={{ marginTop: 4 }}>
            {top ? `Last time ${fmtKg(top.weight_kg)} kg × ${top.reps ?? '–'} · ${fmtShort(last!.workout.date)}` : 'First time logging this'}
          </p>
          {notes && <p className="small muted" style={{ marginTop: 2 }}>{notes}</p>}
        </div>
        <button type="button" className="icon-btn sm muted" style={{ margin: '-6px -8px 0 0' }} aria-label="Exercise options" onClick={() => setMenu(true)}>
          <IconDots />
        </button>
      </div>

      <div className="set-cols set-hdr"><span>SET</span><span>PREV</span><span>KG</span><span>REPS</span><span /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {sets.map((s, i) => <SetRow key={s.id} set={s} n={i + 1} hint={last?.sets[i]} onTicked={onTicked} />)}
      </div>

      <button type="button" className="btn soft" onClick={() => addSet(workout.id, sets[0].exercise_id, sets)}>+ Add set</button>

      {menu && (
        <Sheet title={exercise?.name ?? 'Exercise'} onClose={() => setMenu(false)}>
          <div className="list">
            {exercise && <Link to={`/exercise/${exercise.id}`} className="row"><span className="grow t">History & progress</span><IconChevron className="chev" /></Link>}
            {sets.length > 1 && (
              <button className="row" onClick={async () => { await remove('sets', sets.at(-1)!.id); setMenu(false) }}>
                <span className="grow t">Remove last set</span>
              </button>
            )}
            <button className="row" onClick={async () => {
              if (confirm(`Remove ${exercise?.name ?? 'this exercise'} from the workout?`)) { await remove('sets', sets.map((s) => s.id)); setMenu(false) }
            }}><span className="grow t neg">Remove from workout</span></button>
          </div>
        </Sheet>
      )}
    </section>
  )
}

const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function SetRow({ set, n, hint, onTicked }: { set: WorkoutSet; n: number; hint?: WorkoutSet; onTicked: () => void }) {
  const [w, setW] = useState(set.weight_kg?.toString() ?? '')
  const [r, setR] = useState(set.reps?.toString() ?? '')
  // Pick up stored changes (e.g. from another device). Only reset the field whose
  // stored value changed, so saving one field never wipes what is typed in the other.
  const [seen, setSeen] = useState({ w: set.weight_kg, r: set.reps })
  if (seen.w !== set.weight_kg || seen.r !== set.reps) {
    setSeen({ w: set.weight_kg, r: set.reps })
    if (seen.w !== set.weight_kg) setW(set.weight_kg?.toString() ?? '')
    if (seen.r !== set.reps) setR(set.reps?.toString() ?? '')
  }

  const values = () => {
    const reps = num(r)
    return { weight_kg: num(w), reps: reps == null ? null : Math.round(reps) }
  }
  const commit = () => {
    const v = values()
    if (v.weight_kg !== set.weight_kg || v.reps !== set.reps) void patch<WorkoutSet>('sets', set.id, v)
  }
  const toggle = () => {
    const v = values()
    // Ticking an empty row adopts the placeholders (last session's values).
    if (!set.done && v.weight_kg == null && hint?.weight_kg != null) v.weight_kg = hint.weight_kg
    if (!set.done && v.reps == null && hint?.reps != null) v.reps = hint.reps
    void patch<WorkoutSet>('sets', set.id, { ...v, done: !set.done })
    if (!set.done) onTicked()
  }
  const prev = hint ? `${fmtKg(hint.weight_kg)} × ${hint.reps ?? '–'}` : '–'

  return (
    <div className={`set-cols set-row ${set.done ? 'done' : ''}`}>
      <span className="n">{n}</span>
      <span className="prev">{prev}</span>
      {set.done ? (
        <>
          <span className="val">{fmtKg(set.weight_kg)}</span>
          <span className="val">{set.reps ?? '–'}</span>
        </>
      ) : (
        <>
          <input className="set-input" inputMode="decimal" value={w} placeholder={hint?.weight_kg != null ? fmtKg(hint.weight_kg) : 'kg'}
            onChange={(e) => setW(e.target.value)} onBlur={commit} aria-label={`Set ${n} weight in kg`} />
          <input className="set-input" inputMode="numeric" value={r} placeholder={hint?.reps != null ? String(hint.reps) : '0'}
            onChange={(e) => setR(e.target.value)} onBlur={commit} aria-label={`Set ${n} reps`} />
        </>
      )}
      <button type="button" className={`set-check ${set.done ? 'done' : ''}`} onClick={toggle}
        aria-label={set.done ? `Mark set ${n} not done` : `Mark set ${n} done`} aria-pressed={set.done}>
        {set.done && <Tick size={14} width={3} />}
      </button>
    </div>
  )
}

function ExercisePicker({ exclude, onPick, onClose }: { exclude: string[]; onPick: (id: string) => void; onClose: () => void }) {
  const exercises = useExercises()
  const machines = useMachines()
  const allSets = useAllSets()
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)

  const lastUsed = useMemo(() => {
    const m = new Map<string, string>()
    for (const s of allSets ?? []) if ((m.get(s.exercise_id) ?? '') < s.created_at) m.set(s.exercise_id, s.created_at)
    return m
  }, [allSets])

  if (creating) {
    return (
      <Sheet title="New exercise" onClose={onClose}>
        <ExerciseForm initialName={q} onSaved={onPick} />
      </Sheet>
    )
  }

  const query = q.trim().toLowerCase()
  const machineName = (e: Exercise) => machines?.find((m) => m.id === e.machine_id)?.name
  const list = (exercises ?? [])
    .filter((e) => !exclude.includes(e.id))
    .filter((e) => !query || e.name.toLowerCase().includes(query) || machineName(e)?.toLowerCase().includes(query))
    .sort((a, b) => (lastUsed.get(b.id) ?? '').localeCompare(lastUsed.get(a.id) ?? '') || a.name.localeCompare(b.name))

  return (
    <Sheet title="Add exercise" onClose={onClose}>
      <input className="input" style={{ marginBottom: 10 }} placeholder="Search exercises or machines" value={q} onChange={(e) => setQ(e.target.value)} />
      <button className="btn outline block" style={{ marginBottom: 12 }} onClick={() => setCreating(true)}>
        + {q.trim() ? `Create “${q.trim()}”` : 'New exercise'}
      </button>
      {list.length > 0 && (
        <div className="list">
          {list.map((e) => (
            <button key={e.id} className="row tall" onClick={() => onPick(e.id)}>
              <div className="grow">
                <div className="t b">{e.name}</div>
                <div className="s">
                  {[machineName(e), lastUsed.get(e.id) ? `last ${fmtShort(toISODate(new Date(lastUsed.get(e.id)!)))}` : null].filter(Boolean).join(' · ') || 'Never logged'}
                </div>
              </div>
              <IconChevron className="chev" />
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}
