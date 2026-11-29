import { useState, type FormEvent } from 'react'
import type { Exercise, Machine } from '../lib/db'
import { useMachines } from '../lib/queries'
import { newId, save } from '../lib/store'

const NEW = '__new__'

/** Create or edit an exercise, optionally creating a new machine inline. */
export function ExerciseForm({
  exercise, initialName = '', onSaved,
}: {
  exercise?: Exercise
  initialName?: string
  onSaved: (id: string) => void
}) {
  const machines = useMachines()
  const [name, setName] = useState(exercise?.name ?? initialName)
  const [machineId, setMachineId] = useState(exercise?.machine_id ?? '')
  const [newMachine, setNewMachine] = useState('')
  const [notes, setNotes] = useState(exercise?.notes ?? '')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    let mId: string | null = machineId || null
    if (machineId === NEW) {
      if (!newMachine.trim()) return
      mId = newId()
      await save<Machine>('machines', { id: mId, name: newMachine.trim(), notes: null })
    }
    const id = exercise?.id ?? newId()
    await save<Exercise>('exercises', {
      id, name: name.trim(), machine_id: mId, notes: notes.trim() || null, archived: exercise?.archived ?? false,
    })
    onSaved(id)
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="ex-name">Exercise name</label>
        <input id="ex-name" className="input" required value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Chest press" autoFocus={!exercise} />
      </div>
      <div className="field">
        <label htmlFor="ex-machine">Machine / equipment</label>
        <select id="ex-machine" className="input" value={machineId} onChange={(e) => setMachineId(e.target.value)}>
          <option value="">None (free weight / bodyweight)</option>
          {machines?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          <option value={NEW}>+ New machine…</option>
        </select>
      </div>
      {machineId === NEW && (
        <div className="field">
          <label htmlFor="ex-new-machine">New machine name</label>
          <input id="ex-new-machine" className="input" required value={newMachine}
            onChange={(e) => setNewMachine(e.target.value)} placeholder="e.g. Technogym chest press" />
        </div>
      )}
      <div className="field">
        <label htmlFor="ex-notes">Notes · seat height, grip, cues</label>
        <input id="ex-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
      </div>
      <button className="btn block">{exercise ? 'Save' : 'Create exercise'}</button>
    </form>
  )
}
