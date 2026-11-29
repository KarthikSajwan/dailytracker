import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Task } from '../lib/db'
import { useTasks } from '../lib/queries'
import { newId, patch, remove, save } from '../lib/store'
import { IconBack, IconDown, IconTrash, IconUp } from '../components/Icons'

export function TasksEditor() {
  const tasks = useTasks()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  if (!tasks) return null

  const add = async () => {
    if (!name.trim()) return
    const max = tasks.reduce((m, t) => Math.max(m, t.sort_order), -1)
    await save<Task>('tasks', { id: newId(), name: name.trim(), sort_order: max + 1, archived: false })
    setName('')
  }
  const move = async (i: number, dir: -1 | 1) => {
    const a = tasks[i], b = tasks[i + dir]
    if (!b) return
    await patch<Task>('tasks', a.id, { sort_order: b.sort_order })
    await patch<Task>('tasks', b.id, { sort_order: a.sort_order === b.sort_order ? a.sort_order + dir : a.sort_order })
  }

  return (
    <>
      <header>
        <button className="icon-btn" style={{ marginLeft: -12 }} onClick={() => navigate(-1)} aria-label="Back"><IconBack /></button>
        <p className="eyebrow">Same list every day · resets at midnight</p>
        <h1 className="title">Checklist</h1>
      </header>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); void add() }}>
        <input className="input" style={{ background: 'var(--card)' }} placeholder="New task, e.g. Creatine" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()}>Add</button>
      </form>
      <div className="list">
        {tasks.map((t, i) => (
          <div key={t.id} className="row" style={{ paddingRight: 6, gap: 4 }}>
            <input className="plain-input grow" style={{ fontSize: 15 }} defaultValue={t.name} aria-label="Task name"
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) void patch<Task>('tasks', t.id, { name: v }) }} />
            <button className="icon-btn sm muted" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><IconUp /></button>
            <button className="icon-btn sm muted" onClick={() => move(i, 1)} disabled={i === tasks.length - 1} aria-label="Move down"><IconDown /></button>
            <button className="icon-btn sm muted" aria-label="Delete task"
              onClick={() => confirm(`Delete “${t.name}”? Past completions stay in your history.`) && remove('tasks', t.id)}><IconTrash /></button>
          </div>
        ))}
        {!tasks.length && <div className="empty">No tasks yet.</div>}
      </div>
      <p className="small muted" style={{ padding: '0 4px' }}>Tap a task name to rename it.</p>
    </>
  )
}
