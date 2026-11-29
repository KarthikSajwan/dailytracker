import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Machine } from '../lib/db'
import { useExercises, useMachines } from '../lib/queries'
import { newId, patch, remove, save } from '../lib/store'
import { ExerciseForm } from '../components/ExerciseForm'
import { Sheet } from '../components/Sheet'
import { IconBack, IconChevron } from '../components/Icons'

export function Exercises() {
  const exercises = useExercises()
  const machines = useMachines()
  const navigate = useNavigate()
  const [newEx, setNewEx] = useState(false)
  const [machine, setMachine] = useState<Machine | 'new' | null>(null)

  if (!exercises || !machines) return null
  return (
    <>
      <header>
        <button className="icon-btn" style={{ marginLeft: -12 }} onClick={() => navigate(-1)} aria-label="Back"><IconBack /></button>
        <h1 className="title">Exercises</h1>
      </header>

      <section className="section">
        <div className="section-head">
          <h2 className="h2">Exercises</h2>
          <button type="button" className="pill ink" style={{ height: 32 }} onClick={() => setNewEx(true)}>+ Add</button>
        </div>
        <div className="list">
          {exercises.map((e) => {
            const m = machines.find((x) => x.id === e.machine_id)
            return (
              <Link key={e.id} to={`/exercise/${e.id}`} className="row tall">
                <div className="grow">
                  <div className="t b">{e.name}</div>
                  <div className="s">{m?.name ?? 'Free weight / bodyweight'}</div>
                </div>
                {m && <span className="chip">Machine</span>}
                <IconChevron className="chev" />
              </Link>
            )
          })}
          {!exercises.length && <div className="empty">Add the exercises you do. You can also add them mid-workout.</div>}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="h2">Machines</h2>
          <button type="button" className="pill ink" style={{ height: 32 }} onClick={() => setMachine('new')}>+ Add</button>
        </div>
        <div className="list">
          {machines.map((m) => (
            <button key={m.id} className="row tall" onClick={() => setMachine(m)}>
              <div className="grow">
                <div className="t b">{m.name}</div>
                <div className="s">
                  {[m.notes, `${exercises.filter((e) => e.machine_id === m.id).length} exercises`].filter(Boolean).join(' · ')}
                </div>
              </div>
              <IconChevron className="chev" />
            </button>
          ))}
          {!machines.length && <div className="empty">No machines yet. Save seat and pad settings here.</div>}
        </div>
      </section>

      {newEx && (
        <Sheet title="New exercise" onClose={() => setNewEx(false)}>
          <ExerciseForm onSaved={() => setNewEx(false)} />
        </Sheet>
      )}
      {machine && <MachineSheet machine={machine === 'new' ? undefined : machine} onClose={() => setMachine(null)} />}
    </>
  )
}

function MachineSheet({ machine, onClose }: { machine?: Machine; onClose: () => void }) {
  const [name, setName] = useState(machine?.name ?? '')
  const [notes, setNotes] = useState(machine?.notes ?? '')
  return (
    <Sheet title={machine ? 'Edit machine' : 'New machine'} onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        if (machine) await patch<Machine>('machines', machine.id, { name: name.trim(), notes: notes.trim() || null })
        else await save<Machine>('machines', { id: newId(), name: name.trim(), notes: notes.trim() || null })
        onClose()
      }}>
        <div className="field">
          <label htmlFor="m-name">Name</label>
          <input id="m-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Leg press (Hammer Strength)" />
        </div>
        <div className="field">
          <label htmlFor="m-notes">Settings / notes</label>
          <input id="m-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Seat 5, back pad 3" />
        </div>
        <div className="stack">
          <button className="btn block">Save</button>
          {machine && (
            <button type="button" className="btn danger block" onClick={async () => {
              if (confirm(`Delete ${machine.name}? Exercises using it are kept.`)) { await remove('machines', machine.id); onClose() }
            }}>Delete machine</button>
          )}
        </div>
      </form>
    </Sheet>
  )
}
